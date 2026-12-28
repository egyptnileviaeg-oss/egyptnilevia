# Database Schema — Egypt Nilevia

Status: **Implemented in Phase 2** as `prisma/schema.prisma` (the authoritative source) and the migration `prisma/migrations/20261201005158_init`. The listings below are the design; the implementation differs only as follows:

**MySQL translation (D-027).** Provider `mysql` (MySQL 8 / MariaDB), tables in `snake_case` via `@@map`.
| Design (PostgreSQL) | Implemented (MySQL) |
|---|---|
| `@db.Citext` emails | `VarChar(254)`, lowercased by `normalizeEmail()` before every write and lookup |
| `String[]` | `Json` (for example `StaffInvitation.roleIds`, `PaymentMethod.acceptedCurrencies`) |
| `searchVector tsvector` + `pg_trgm` | `@@fulltext` indexes on translation name/title/summary columns |
| Long text | `@db.Text` / `@db.MediumText` |
| `ExchangeRate` | Not created: USD only (D-028) |
| pg-boss job schema | Not used; `email_log` is the email outbox (D-029) |

**Added in Phase 2:** Better Auth tables (`session`, `account`, `verification`, `two_factor` with lockout counters, `rate_limit`), `rate_limit_bucket` (app rate limits), `email_log` (outbox), `login_event.reason`, `staff_invitation.revokedAt`, `user.status`/`deletedAt`.
**CHECK constraints** (raw SQL at the end of the migration): `departure_seats_check` (0 ≤ reserved ≤ capacity), `review_rating_check` (1–5), `booking_amounts_check`, `payment_amount_check`, `refund_amount_check`, `price_tier_amount_check` (non-negative money). Phase 4 adds `booking_seats_check` (`seats >= 0`, `seatState` in NONE/HELD/RESERVED) with the columns `booking.seats`, `seatState`, `paymentDueAt` and `preferredPaymentMethod` and an index on `(status, paymentDueAt)` (migration `20261201053149_booking_engine`, D-040).

## Conventions
- Design written for PostgreSQL 16+; implemented on MySQL (see above). Prisma 7. IDs: `String @id @default(cuid(2))` unless noted. Every table has `createdAt`, `updatedAt` (omitted below for brevity).
- **Money:** `Decimal @db.Decimal(14,2)` + `currency String @db.Char(3)`. Never floats (D-003).
- **Translations:** `XxxTranslation` tables keyed `@@unique([xxxId, locale])` with `status TranslationStatus` (D-007).
- **Soft delete** (`deletedAt`) only where recovery matters: media, products, articles, pages, users. Financial and booking records are never deleted; they are cancelled/voided.
- **Snapshots:** bookings copy product title, options, prices and currency at booking time so later edits never change past bookings.
- Extensions: `citext` (emails), `pg_trgm` (search), `unaccent`.

## Entity overview

```mermaid
erDiagram
  USER ||--o| CUSTOMER_PROFILE : has
  USER ||--o| STAFF_PROFILE : has
  STAFF_PROFILE }o--o{ ROLE : "StaffRole"
  ROLE ||--o{ ROLE_PERMISSION : grants
  DESTINATION ||--o{ PRODUCT : "primary"
  PRODUCT }o--o{ CATEGORY : "ProductCategory"
  PRODUCT ||--o{ PRODUCT_TRANSLATION : ""
  PRODUCT ||--o{ PRICE_TIER : ""
  PRODUCT ||--o{ PRODUCT_OPTION : ""
  PRODUCT ||--o{ AVAILABILITY_RULE : ""
  PRODUCT ||--o{ DEPARTURE : ""
  DEPARTURE ||--o{ BOOKING : ""
  BOOKING ||--o{ BOOKING_TRAVELLER : ""
  BOOKING ||--o{ BOOKING_LINE : ""
  BOOKING ||--o{ BOOKING_EVENT : ""
  BOOKING ||--o{ PAYMENT : ""
  PAYMENT ||--o{ REFUND : ""
  BOOKING |o--o| REVIEW : ""
  MEDIA_ASSET ||--o{ MEDIA_USAGE : ""
  ARTICLE }o--|| ARTICLE_CATEGORY : ""
  ENQUIRY ||--o{ ENQUIRY_NOTE : ""
```

## Enums

```prisma
enum UserKind            { CUSTOMER STAFF }
enum UserStatus          { ACTIVE SUSPENDED PENDING_VERIFICATION }
enum TranslationStatus   { DRAFT IN_PROGRESS NEEDS_REVIEW PUBLISHED }
enum PublishStatus       { DRAFT SCHEDULED PUBLISHED UNPUBLISHED ARCHIVED }
enum ProductType         { TOUR EXCURSION }
enum BookingMode         { INSTANT ON_REQUEST }
enum PricingModel        { PER_PERSON PER_GROUP PRIVATE_FLAT }
enum PaxType             { ADULT CHILD INFANT }
enum DepartureStatus     { OPEN CLOSED BLOCKED CANCELLED }
enum RuleKind            { WEEKLY DATE_RANGE SPECIFIC_DATES }
enum BookingStatus       { PENDING AWAITING_PAYMENT CONFIRMED IN_PROGRESS COMPLETED CANCELLED REFUNDED }
enum PaymentStatus       { UNPAID DEPOSIT_PAID PARTIALLY_PAID FULLY_PAID REFUND_PENDING PARTIALLY_REFUNDED REFUNDED FAILED }
enum PaymentMethodCode   { PAYPAL BANK_TRANSFER INSTAPAY VODAFONE_CASH CASH_ON_SITE }
enum PaymentRecordStatus { CREATED PENDING_VERIFICATION COMPLETED REJECTED FAILED VOIDED }
enum RefundStatus        { REQUESTED APPROVED PROCESSING COMPLETED REJECTED }
enum EnquiryType         { CONTACT TAILOR_MADE BOOKING GENERAL }
enum EnquiryStatus       { NEW OPEN IN_PROGRESS REPLIED CONVERTED CLOSED }
enum ReviewStatus        { PENDING APPROVED REJECTED HIDDEN }
enum MediaKind           { IMAGE VIDEO DOCUMENT }
enum DiscountType        { PERCENTAGE FIXED }
enum PageTemplate        { STANDARD THEME LEGAL ABOUT CONTACT LANDING }
enum NotificationChannel { IN_APP EMAIL }
```
`CASH_ON_SITE` is included for staff-recorded payments only (not offered online) — remove if not used.

## 1. Identity, staff and access

```prisma
model User {
  id             String     @id @default(cuid(2))
  kind           UserKind
  email          String     @unique @db.Citext
  emailVerified  Boolean    @default(false)
  name           String
  image          String?
  status         UserStatus @default(PENDING_VERIFICATION)
  preferredLocale   String  @default("en")
  preferredCurrency String  @default("USD") @db.Char(3)
  twoFactorEnabled  Boolean @default(false)
  deletedAt      DateTime?
  // Better Auth relations
  sessions  Session[]
  accounts  Account[]       // credential hashes live here (Better Auth), argon2id/scrypt
  customer  CustomerProfile?
  staff     StaffProfile?
}
model Session      { id String @id; userId String; token String @unique; expiresAt DateTime; ipAddress String?; userAgent String?; revokedAt DateTime? }
model Account      { id String @id; userId String; providerId String; accountId String; password String?; /* … Better Auth fields */ }
model Verification { id String @id; identifier String; value String; expiresAt DateTime }
model TwoFactor    { id String @id; userId String @unique; secret String; backupCodes String } // secrets encrypted at rest

model CustomerProfile {
  userId      String  @id
  phone       String?
  country     String? @db.Char(2)        // ISO-3166
  dateOfBirth DateTime? @db.Date
  marketingConsentAt DateTime?
  notes       String?                      // staff-only
}

model StaffProfile {
  userId      String  @id
  jobTitle    String?
  phone       String?
  invitedById String?
  suspendedAt DateTime?
  roles       StaffRole[]
}
model Role {
  id          String  @id @default(cuid(2))
  key         String  @unique                 // e.g. "booking_manager"
  name        String
  description String?
  isSystem    Boolean @default(false)          // seeded roles: editable perms, not deletable
  permissions RolePermission[]
}
model RolePermission { roleId String; permission String; @@id([roleId, permission]) }  // "booking:confirm", "*"
model StaffRole      { staffId String; roleId String; @@id([staffId, roleId]) }
model StaffInvitation {
  id String @id @default(cuid(2)); email String @db.Citext; roleIds String[]
  tokenHash String @unique; expiresAt DateTime; acceptedAt DateTime?; invitedById String
}
model LoginEvent { id String @id @default(cuid(2)); userId String?; email String; success Boolean; ipAddress String?; userAgent String?; at DateTime @default(now()) ; @@index([userId, at]) }
model AuditLog {
  id String @id @default(cuid(2)); actorId String?; action String   // "booking.cancel", "role.update"
  entityType String; entityId String; before Json?; after Json?; ipAddress String?
  at DateTime @default(now())
  @@index([entityType, entityId]) @@index([actorId, at])
}
```
Permission keys live in code (`src/lib/permissions.ts`) and are validated on write. Default roles and their initial permission sets are listed in `SECURITY.md` §3.

## 2. Localisation and currency

```prisma
model Locale   { code String @id /* en, ar, ru, it, de, zh, es */; name String; nativeName String; dir String @default("ltr"); enabled Boolean @default(true); sortOrder Int }
model Currency { code String @id @db.Char(3); symbol String; decimals Int @default(2); enabled Boolean @default(true) }
model ExchangeRate {
  id String @id @default(cuid(2)); base String @db.Char(3); quote String @db.Char(3)
  rate Decimal @db.Decimal(18,8); source String /* "manual" | provider */; effectiveAt DateTime
  @@index([base, quote, effectiveAt])
}
```
Display-currency conversions are labelled as estimates; charges use the product's base currency (Q3).

## 3. Catalogue

```prisma
model Destination {
  id String @id @default(cuid(2)); key String @unique   // "hurghada"
  heroAssetId String?; latitude Decimal? @db.Decimal(9,6); longitude Decimal? @db.Decimal(9,6)
  sortOrder Int @default(0); status PublishStatus @default(DRAFT); deletedAt DateTime?
  translations DestinationTranslation[]; highlights DestinationHighlight[]; faqs FaqAssignment[]
}
model DestinationTranslation {
  id String @id @default(cuid(2)); destinationId String; locale String
  name String; slug String; intro String?; body Json?      // Tiptap JSON
  bestTimeToVisit String?; seoTitle String?; seoDescription String?
  status TranslationStatus @default(DRAFT)
  @@unique([destinationId, locale]) @@unique([locale, slug])
}
model DestinationHighlight { id String @id; destinationId String; assetId String?; sortOrder Int; translations Json /* {locale:{title,text,status}} small, display-only */ }

model Category {               // "Sea & islands", "Desert adventures", "Culture & discovery", "Slow moments", …
  id String @id @default(cuid(2)); key String @unique; appliesTo ProductType[]; sortOrder Int
  translations CategoryTranslation[]
}
model CategoryTranslation { id String @id; categoryId String; locale String; name String; slug String; status TranslationStatus; @@unique([categoryId, locale]) @@unique([locale, slug]) }

model Product {
  id String @id @default(cuid(2)); code String @unique      // human ID, e.g. "EXC-HRG-012"
  type ProductType; bookingMode BookingMode @default(ON_REQUEST)
  primaryDestinationId String; destinations ProductDestination[]
  categories ProductCategory[]
  durationMinutes Int?; durationDays Int?; durationLabelOverride Boolean @default(false)
  baseCurrency String @db.Char(3)
  pricingModel PricingModel @default(PER_PERSON)
  minParticipants Int @default(1); maxParticipants Int?
  minAge Int?; childAgeMin Int @default(2); childAgeMax Int @default(11)
  cutoffHours Int @default(24)                         // booking cut-off before departure
  depositType DiscountType?; depositValue Decimal? @db.Decimal(14,2)
  coverAssetId String?; videoAssetIds String[]
  isFeatured Boolean @default(false); featuredOrder Int?
  status PublishStatus @default(DRAFT); publishedAt DateTime?; deletedAt DateTime?
  needsReview Boolean @default(false)                  // imported data awaiting admin check
  provenance Json?        // {source:"benutours.com", url, importedAt, authorizedBy, fieldsUnverified:[…]}
  translations ProductTranslation[]; itinerary ItineraryStop[]; priceTiers PriceTier[]
  options ProductOption[]; pickupPoints PickupPoint[]; gallery ProductMedia[]
  availabilityRules AvailabilityRule[]; departures Departure[]
  @@index([type, status]) @@index([primaryDestinationId, status])
}
model ProductDestination { productId String; destinationId String; @@id([productId, destinationId]) }
model ProductCategory    { productId String; categoryId String;    @@id([productId, categoryId]) }
model ProductTranslation {
  id String @id @default(cuid(2)); productId String; locale String
  title String; slug String; summary String?; description Json?
  included String[]; excluded String[]; importantInfo Json?; participantRequirements Json?
  meetingInfo String?; cancellationPolicy Json?
  seoTitle String?; seoDescription String?; ogAssetId String?
  status TranslationStatus @default(DRAFT); reviewedById String?; reviewedAt DateTime?
  searchVector Unsupported("tsvector")?    // generated column, see migration
  @@unique([productId, locale]) @@unique([locale, slug])
}
model ItineraryStop { id String @id; productId String; dayNumber Int?; sortOrder Int; startTime String?; assetId String?; translations Json /* {locale:{title,text}} */ }
model ProductMedia  { productId String; assetId String; sortOrder Int; @@id([productId, assetId]) }

model PriceTier {                 // seasonal and pax-type pricing
  id String @id @default(cuid(2)); productId String; label String?
  validFrom DateTime? @db.Date; validTo DateTime? @db.Date   // null = always
  paxType PaxType?                // for PER_PERSON
  minGroupSize Int?; maxGroupSize Int?                       // group / private bands
  amount Decimal @db.Decimal(14,2); currency String @db.Char(3)
  priority Int @default(0)        // most specific wins
  @@index([productId, validFrom, validTo])
}
model ProductOption {             // extras: "Premium upgrade", "Private transfer", "Lunch"
  id String @id @default(cuid(2)); productId String
  pricingModel PricingModel; amount Decimal @db.Decimal(14,2); currency String @db.Char(3)
  required Boolean @default(false); maxQuantity Int?; active Boolean @default(true)
  translations Json               // {locale:{name,description,status}}
}
model PickupPoint { id String @id; productId String?; destinationId String; name String; type String /* hotel|meeting_point */; pickupTimeOffsetMin Int?; extraFee Decimal? @db.Decimal(14,2) }
model TaxFee      { id String @id; name String; kind DiscountType; value Decimal @db.Decimal(14,4); appliesToAll Boolean; productIds String[]; inclusive Boolean @default(true) }
```

## 4. Availability

```prisma
model AvailabilityRule {
  id String @id @default(cuid(2)); productId String; kind RuleKind
  daysOfWeek Int[]                       // 0–6, for WEEKLY
  dateFrom DateTime? @db.Date; dateTo DateTime? @db.Date; specificDates DateTime[] @db.Date
  startTimes String[]                    // "08:00" Africa/Cairo
  capacity Int; active Boolean @default(true)
}
model Departure {
  id String @id @default(cuid(2)); productId String; ruleId String?
  startsAt DateTime                      // UTC; displayed in Africa/Cairo
  capacity Int; seatsReserved Int @default(0); seatsHeld Int @default(0)
  status DepartureStatus @default(OPEN); isOverride Boolean @default(false); note String?
  @@unique([productId, startsAt]) @@index([startsAt, status])
}
// migration adds: CHECK (seats_reserved + seats_held <= capacity AND seats_reserved >= 0 AND seats_held >= 0)
model BlackoutDate { id String @id; productId String?; date DateTime @db.Date; reason String? }  // null product = all
```

## 5. Bookings

```prisma
model Booking {
  id String @id @default(cuid(2))
  reference String @unique                   // "NLV-7K3Q-92HD" (non-sequential, unambiguous chars)
  customerId String?                         // null for guest checkout
  contactName String; contactEmail String @db.Citext; contactPhone String?; contactCountry String? @db.Char(2)
  productId String; departureId String?; travelDate DateTime @db.Date
  status BookingStatus @default(PENDING); paymentStatus PaymentStatus @default(UNPAID)
  productSnapshot Json                       // title, type, duration, locale, cancellation policy as shown
  currency String @db.Char(3)
  subtotal Decimal @db.Decimal(14,2); discountTotal Decimal @db.Decimal(14,2) @default(0)
  taxTotal Decimal @db.Decimal(14,2) @default(0); total Decimal @db.Decimal(14,2)
  depositDue Decimal? @db.Decimal(14,2); amountPaid Decimal @db.Decimal(14,2) @default(0)
  amountRefunded Decimal @db.Decimal(14,2) @default(0)
  couponId String?; pickupPointId String?; pickupDetails String?
  customerNotes String?; locale String; source String @default("web") // web|dashboard|enquiry
  assignedStaffId String?; enquiryId String?
  confirmedAt DateTime?; cancelledAt DateTime?; cancellationReason String?
  lines BookingLine[]; travellers BookingTraveller[]; events BookingEvent[]; notes BookingNote[]
  payments Payment[]; holds BookingHold[]
  @@index([status, travelDate]) @@index([customerId]) @@index([contactEmail])
}
model BookingLine {               // priced lines: pax types, options, taxes, discounts
  id String @id; bookingId String; kind String /* PAX|GROUP|OPTION|FEE|DISCOUNT|TAX|TAX_INCL */
  label String; paxType PaxType?; quantity Int; unitAmount Decimal @db.Decimal(14,2); lineTotal Decimal @db.Decimal(14,2)
  refId String?                   // PriceTier / ProductOption / TaxFee / Coupon id
}
model BookingTraveller { id String @id; bookingId String; paxType PaxType; fullName String; nationality String? @db.Char(2); dateOfBirth DateTime? @db.Date; passportNumber String? /* encrypted, only if operationally required */ }
model BookingHold  { id String @id; bookingId String; departureId String; seats Int; expiresAt DateTime; releasedAt DateTime?; @@index([expiresAt]) }
model BookingEvent { id String @id @default(cuid(2)); bookingId String; actorId String?; type String /* created|status_changed|payment_recorded|email_sent|edited */; data Json?; at DateTime @default(now()); @@index([bookingId, at]) }
model BookingNote  { id String @id; bookingId String; authorId String; body String; internal Boolean @default(true); createdAt DateTime @default(now()) }
```
`paymentStatus`, `amountPaid` and `amountRefunded` are **derived** by the payment service from `Payment`/`Refund` rows inside the same transaction, never edited directly (D-016).

## 6. Payments

```prisma
model PaymentMethod {
  code PaymentMethodCode @id; enabled Boolean @default(false); sortOrder Int
  acceptedCurrencies String[]; allowsDeposit Boolean @default(true)
  config Json                     // non-secret display config: bank name, IBAN, SWIFT, InstaPay address, wallet number
  translations Json               // {locale:{label, instructions, status}}
}                                  // PayPal secrets come from env vars only, never this table
model Payment {
  id String @id @default(cuid(2)); bookingId String; method PaymentMethodCode
  status PaymentRecordStatus; amount Decimal @db.Decimal(14,2); currency String @db.Char(3)
  amountInBookingCurrency Decimal @db.Decimal(14,2); fxRate Decimal? @db.Decimal(18,8)
  providerOrderId String?; providerCaptureId String? @unique   // PayPal idempotency
  customerReference String?; proofAssetId String?             // private bucket
  verifiedById String?; verifiedAt DateTime?; rejectionReason String?; paidAt DateTime?
  raw Json?                        // provider payload (sanitised)
  refunds Refund[]
  @@index([status, method]) @@index([bookingId])
}
model Refund {
  id String @id @default(cuid(2)); paymentId String; bookingId String
  amount Decimal @db.Decimal(14,2); currency String @db.Char(3); reason String
  status RefundStatus; providerRefundId String? @unique; processedById String?; processedAt DateTime?
}
model WebhookEvent { id String @id /* provider event id */; provider String; type String; payload Json; processedAt DateTime?; error String?; receivedAt DateTime @default(now()) }
model Coupon {
  id String @id @default(cuid(2)); code String @unique @db.Citext; type DiscountType; value Decimal @db.Decimal(14,2)
  currency String? @db.Char(3); startsAt DateTime?; endsAt DateTime?; maxUses Int?; maxUsesPerCustomer Int?
  usedCount Int @default(0); minBookingAmount Decimal? @db.Decimal(14,2)
  productIds String[]; customerEmails String[]; active Boolean @default(true)
}
model CouponRedemption { id String @id; couponId String; bookingId String @unique; customerId String?; at DateTime @default(now()) }
```

## 7. Customers, reviews, enquiries, notifications

```prisma
model Favorite { userId String; productId String; createdAt DateTime @default(now()); @@id([userId, productId]) }
model Review {
  id String @id @default(cuid(2)); bookingId String? @unique /* null: open form, D-081 */; productId String; customerId String?; email String? /* staff only */; consentAt DateTime?
  displayName String; country String? @db.Char(2); rating Int /* CHECK 1..5 */; title String?; body String; locale String
  photoAssetId String?; status ReviewStatus @default(PENDING); moderatedById String?; moderatedAt DateTime?; rejectionReason String?
  @@index([productId, status])
}
model Testimonial { id String @id; reviewId String?; quote String; author String; country String?; assetId String?; locale String; status PublishStatus; sortOrder Int }
model Enquiry {
  id String @id @default(cuid(2)); type EnquiryType; status EnquiryStatus @default(NEW)
  name String; email String @db.Citext; phone String?; country String? @db.Char(2)
  preferredContact String?        // email|phone|whatsapp
  subject String?; message String?; sourcePage String?; locale String
  productId String?; data Json?    // tailor-made answers (validated by Zod schema version)
  assignedToId String?; nextFollowUpAt DateTime?; convertedBookingId String?
  consentAt DateTime; notes EnquiryNote[]; messages EnquiryMessage[]
  @@index([status, type, createdAt])
}
model EnquiryNote    { id String @id; enquiryId String; authorId String; body String; createdAt DateTime @default(now()) }
model EnquiryMessage { id String @id; enquiryId String; direction String /* outbound|inbound */; subject String; body String; sentById String?; emailMessageId String?; createdAt DateTime @default(now()) }
model SupportTicket {           // Phase 5 (D-044)
  id String @id; reference String @unique /* SUP-XXXX-XXXX */; customerId String; bookingId String? /* SetNull */
  kind String /* CHECK GENERAL|BOOKING|CANCELLATION|DELETION */; subject String; status EnquiryStatus; locale String
  assignedToId String?; lastMessageAt DateTime; messages SupportMessage[]
  @@index([customerId, lastMessageAt]); @@index([status, lastMessageAt])
}
model SupportMessage { id String @id; ticketId String /* cascade */; authorId String?; fromStaff Boolean; body String @db.Text; createdAt DateTime }
model Notification   { id String @id @default(cuid(2)); userId String; channel NotificationChannel; type String; title String; body String; link String?; readAt DateTime?; createdAt DateTime @default(now()); @@index([userId, readAt]) }
model NewsletterSubscriber { id String @id; email String @unique @db.Citext; locale String; status String /* pending|subscribed|unsubscribed */; consentText String; consentAt DateTime; confirmedAt DateTime?; unsubscribedAt DateTime?; unsubscribeTokenHash String @unique }
```

## 8. Content (CMS)

```prisma
model Page {
  id String @id @default(cuid(2)); key String @unique   // "about", "privacy-policy", "the-nile"
  template PageTemplate; status PublishStatus; publishAt DateTime?
  heroAssetId String?; linkedArticleCategoryId String?; deletedAt DateTime?
  translations PageTranslation[]
}
model PageTranslation { id String @id; pageId String; locale String; title String; slug String; body Json; seoTitle String?; seoDescription String?; status TranslationStatus; legalReviewedAt DateTime?; @@unique([pageId, locale]) @@unique([locale, slug]) }

model HomepageSection {           // ordered, typed blocks edited in Homepage Builder
  id String @id @default(cuid(2)); type String   // hero|intro|featured_tours|featured_excursions|destinations|experiences|why_us|reviews|reels|tailor_made|journal|newsletter
  sortOrder Int; enabled Boolean @default(true)
  settings Json                   // validated per type by Zod: refs (productIds[3], destinationIds[3]), asset ids, video options
  translations Json               // {locale:{heading, body, ctaLabel, status}}
}
model NavigationMenu { id String @id; key String @unique /* header|footer_explore|footer_company|footer_support|footer_legal */; items NavigationItem[] }
model NavigationItem { id String @id; menuId String; parentId String?; sortOrder Int; linkType String /* route|page|product|destination|url */; target String; translations Json; visible Boolean @default(true) }
model SocialLink    { id String @id; platform String; url String; sortOrder Int; enabled Boolean }
model CompanySetting { key String @id; value Json; updatedById String? }   // contact info, booking settings, maintenance mode, …

model Faq { id String @id; group String?; sortOrder Int; status PublishStatus; translations Json /* {locale:{q,a,status}} */; assignments FaqAssignment[] }
model FaqAssignment { faqId String; entityType String /* product|destination|page */; entityId String; @@id([faqId, entityType, entityId]) }

model ArticleCategory { id String @id; key String @unique /* heritage|the-nile|deserts|red-sea */; heroAssetId String?; sortOrder Int; translations Json }
model Tag { id String @id; key String @unique; translations Json }
model Author { id String @id; userId String?; name String; bio Json?; avatarAssetId String? }
model Article {
  id String @id @default(cuid(2)); categoryId String; authorId String?; coverAssetId String?
  status PublishStatus; publishAt DateTime?; publishedAt DateTime?; isFeatured Boolean @default(false)
  readingMinutes Int?; deletedAt DateTime?
  translations ArticleTranslation[]; tags ArticleTag[]; related ArticleRelation[] @relation("from")
  @@index([status, publishedAt])
}
model ArticleTranslation { id String @id; articleId String; locale String; title String; slug String; excerpt String?; body Json; seoTitle String?; seoDescription String?; status TranslationStatus; searchVector Unsupported("tsvector")?; @@unique([articleId, locale]) @@unique([locale, slug]) }
model ArticleTag { articleId String; tagId String; @@id([articleId, tagId]) }
model ArticleRelation { fromId String; toType String /* article|product|destination */; toId String; @@id([fromId, toType, toId]) }

model Reel { id String @id; videoAssetId String?; embedUrl String?; posterAssetId String?; platform String?; socialUrl String?; sortOrder Int; status PublishStatus; translations Json /* captions */ }
model Banner { id String @id; placement String; assetId String?; startsAt DateTime?; endsAt DateTime?; status PublishStatus; translations Json }
```
Small display-only translation sets (highlights, itinerary stops, options, nav items, FAQs) use a validated `translations Json` column (`{ [locale]: {…fields, status} }`) to avoid a dozen tiny tables. Large, searchable or slug-bearing content uses dedicated translation tables. The Translation Management module reads both through one `TranslatableField` abstraction.

## 9. Media

```prisma
model MediaFolder { id String @id; parentId String?; name String }
model MediaAsset {
  id String @id @default(cuid(2)); kind MediaKind; folderId String?
  storageKey String @unique; bucket String /* public|private */; mimeType String; bytes Int
  width Int?; height Int?; durationSec Decimal? @db.Decimal(8,2)
  originalFilename String; seoFilename String?; checksum String
  focalX Decimal? @db.Decimal(5,4); focalY Decimal? @db.Decimal(5,4)   // 0..1
  crops Json?                     // {presetKey:{x,y,w,h,rotate}}
  tags String[]; uploadedById String; processingState String /* pending|ready|failed */
  videoSettings Json?             // autoplay, muted, loop, posterAssetId
  deletedAt DateTime?             // Trash
  translations Json               // {locale:{alt, title, caption, description}}
  variants MediaVariant[]; usages MediaUsage[]
  @@index([kind, deletedAt]) 
}
model MediaVariant { id String @id; assetId String; preset String; format String /* avif|webp|jpeg|mp4|webm */; width Int; height Int; storageKey String @unique; bytes Int }
model MediaUsage   { assetId String; entityType String; entityId String; field String; @@id([assetId, entityType, entityId, field]) @@index([entityType, entityId]) }
```

## 10. SEO and system

```prisma
model SeoOverride { id String @id; entityType String; entityId String; locale String; title String?; description String?; canonicalUrl String?; noindex Boolean @default(false); structuredData Json?; @@unique([entityType, entityId, locale]) }
model Redirect    { id String @id; fromPath String @unique; toPath String; statusCode Int @default(301); hits Int @default(0); active Boolean @default(true) }
model LinkCheck   { id String @id; sourceType String; sourceId String; url String; statusCode Int?; checkedAt DateTime; ok Boolean }
model EmailTemplate { id String @id; key String /* booking_confirmed … */; locale String; subject String; body String; status TranslationStatus; @@unique([key, locale]) }
model EmailLog      { id String @id; to String; templateKey String; bookingId String?; status String; providerMessageId String?; error String?; sentAt DateTime? }
model SystemError   { id String @id; source String; message String; context Json?; at DateTime @default(now()) }
model RateLimitBucket { key String @id; count Int; resetAt DateTime }
// pg-boss creates its own schema (`pgboss.*`) for jobs.
```

## 10a. Travel guides and redesign fields (D-064)
- `TravelGuide`: one per destination (`destinationId` unique), status, isFeatured, sortOrder, ogAssetId, relatedProductIds and relatedDestinationIds (JSON id lists).
- `TravelGuideTranslation`: per locale title, slug (unique per locale), excerpt, intro, `sections` (JSON list of typed, reorderable, hideable blocks), SEO fields, status, publishedAt.
- `TravelGuideMedia`: gallery photos with order, cover flag and per-locale caption and alt (JSON).
- `Destination.isFeatured`; `Category.coverAssetId`, `Category.status`, `CategoryTranslation.description`.
- Company setting `nav.megaMenu`: `{ limit, items: [{ productId, assetId }] }`.

## 11. Key constraints and indexes (raw SQL in migrations)
- `departure`: `CHECK (seats_reserved >= 0 AND seats_held >= 0 AND seats_reserved + seats_held <= capacity)`.
- `review.rating`: `CHECK (rating BETWEEN 1 AND 5)`; review insert allowed only when booking `status = COMPLETED` (service + DB trigger).
- Generated `search_vector` columns + GIN indexes on `product_translation`, `article_translation`, `destination_translation`; `pg_trgm` GIN on titles.
- Partial unique index: only one `PUBLISHED` homepage hero section.
- All foreign keys `ON DELETE RESTRICT` for bookings/payments; `CASCADE` only for pure child rows (translations, variants, join tables).

## 11a. Phase 6 notes
No schema change in Phase 6. New `company_setting` keys (D-049): `company.legalName`, `company.email`, `company.phone`, `company.whatsapp`, `company.address`, `company.licence`, `notifications.enquiryEmail`, `notifications.bookingEmail`, `booking.paymentHoldHours`, `booking.requestHoldHours`, `booking.horizonDays`; social links are rows in `social_link`. Bookings made by staff use `source = "dashboard"` and `assignedStaffId`; uploaded images fill `media_asset` and `media_variant` (D-045).

## 12. Seed data (Phase 3)
Locales (7), currencies (EGP, USD, EUR, GBP, CNY, RUB at minimum, display only), 12 system roles + permission sets, the 8 destinations (keys only; copy written later), 4 experience categories, 4 article categories (heritage, the-nile, deserts, red-sea), payment methods (all disabled until configured), email template keys, navigation menus matching the brief's header and footer.

## 13. Import format for catalogue migration
An import job accepts an authorized JSON/CSV export mapped to `Product` + `ProductTranslation(locale=en)`. Every imported product is created with `status = DRAFT`, `needsReview = true` and `provenance` populated. Missing price/duration/inclusions are left `null` and listed in `provenance.fieldsUnverified`; nothing is invented. Prices from a third party are never published as NILEVIA prices without staff confirmation.

## Website analytics (D-075)
`page_view`: one row per consented page view (viewKey unique, at, day in Cairo, pageKey, pageType, contentId, title, path, locale, visitorId and sessionId as keyed hashes, isEntry, isNewVisitor, source, referrerHost, device, browser, engagedSeconds). Indexes: (day, pageType), (pageKey, day), (visitorId, day, pageKey), (sessionId). Rows older than `company_setting` `analytics.retentionMonths` (default 25) are deleted by the daily departures cron.
