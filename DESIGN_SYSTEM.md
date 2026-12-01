# Design System — Egypt Nilevia

Status: **Implemented in Phase 1.** Tokens live in `src/app/globals.css`; every component is shown at `/{locale}/design-system` (D-026). Navy and gold are sampled from the supplied logo (`brand/README.md`).

## 1. Principles
1. **Premium through restraint.** Typography, photography, composition and whitespace carry the brand — not ornament.
2. **Editorial, not template.** Asymmetric layouts, varied section rhythms, large imagery; avoid repeating three-card rows on every section.
3. **Gold is a signature, not a surface.** Gold appears only as the logo's own accent and as rare 1 px details (e.g. an active-nav underline, a section index numeral). Never gold backgrounds, gradients, buttons or dashboard cards.
4. **One system, three expressions.** Public = cinematic; customer portal = calm and clear; dashboard = dense and efficient. Same tokens, different density and motion.
5. **Accessible by default.** WCAG 2.2 AA contrast, visible focus, keyboard and screen-reader support, reduced-motion respect, RTL parity.

## 2. Logo usage
- Source of truth: the supplied EGYPT NILEVIA logo (sailing boat, circular gold nautical element, navy serif wordmark, EGYPT above NILEVIA). **Not yet received (Q1).**
- Never recreate the logo with live text, re-typeset the wordmark, stretch, recolour outside the defined variants, add effects, or place on busy imagery without a scrim.
- Variants prepared in Phase 1 from the original artwork: full-colour (light surfaces), reversed (white/off-white wordmark for navy and photography), single-colour navy, icon mark (boat + circle) for favicon, PWA icons, social avatars.
- Clear space: at least the height of the "E" in EGYPT on all sides. Minimum width: 120 px full lockup, 24 px icon mark.
- Header uses the wordmark crop (D-022); footer uses the full reversed lockup.
- Placements: header, footer, loading state (subtle, ≤ 600 ms, only if a load is perceptible), customer portal, dashboard sidebar, email templates (hosted PNG @2x), booking confirmations, receipts/invoices (vector in PDF), PWA icons (maskable + any).

## 3. Colour tokens

| Token | Value | Use |
|---|---|---|
| `navy-950` | `#00142B` | Deepest surfaces, footer, hero scrims |
| `navy-900` | `#011F42` (logo navy) | Primary brand colour, headings on light, primary buttons |
| `navy-700` | `#1A3D69` | Hover states, dashboard sidebar active |
| `blue-500` | `#3A6A93` | Restrained secondary blue: links, focus ring, charts |
| `blue-100` | `#E3ECF4` | Info backgrounds, selected rows |
| `white` | `#FFFFFF` | Base surface |
| `ivory-50` | `#FAF7F2` | Warm off-white editorial sections |
| `grey-100` | `#F2F3F5` | Very light neutral, dashboard canvas |
| `grey-300` | `#D5D9DF` | Borders, dividers |
| `grey-500` | `#5F6773` | Secondary text (AA on white at ≥ 16 px) |
| `charcoal-900` | `#1C1F24` | Body text |
| `gold-500` | `#BF8B34` (logo gold) | Accent only (see principle 3) |
| `success / warning / danger` | `#2F7A55` / `#8F5A0C` / `#B3261E` | Status only, always paired with text/icon |

Semantic aliases (`--color-surface`, `--color-text`, `--color-primary`, `--color-border`, `--color-focus`, `--color-status-*`) are what components use; raw palette values are not used directly in components. Dark surfaces (footer, hero overlays, optional dashboard dark mode) map the same semantic tokens. All text/background pairs are checked with an automated contrast test.

## 4. Typography

| Role | Latin & Cyrillic | Arabic | Chinese |
|---|---|---|---|
| Display / headlines (≥ 32 px) | **Cormorant Garamond** (high-contrast editorial serif, Latin + Cyrillic) — chosen in Phase 1 as the best match for the logo's flared classical capitals that still has lowercase and Cyrillic | **Cairo** (600–800) | System serif stack: `"Songti SC", "Noto Serif SC", serif` |
| Small caps labels / eyebrows | **Cinzel** — closest to the logo's lettering, but it has **no lowercase and no Cyrillic**, so it is limited to short uppercase Latin labels; Russian falls back to Cormorant small caps | Cairo 600, letter-spacing 0 | Sans stack, no tracking |
| UI, body, forms, tables | **Inter** (chosen in Phase 1) — Latin + Cyrillic, tabular numerals for prices and tables | **Cairo** (400–600) | `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif` |

- Loaded with `next/font` (self-hosted, `display: swap`, subset per script, preloaded only for the active locale's script). Chinese uses system fonts to avoid multi-megabyte web fonts.
- Serif is never used for paragraphs, forms, tables or the dashboard (dashboard is sans throughout; serif only for the page title in the customer portal).
- Arabic: no letter-spacing, larger line-height (1.7 body), no forced uppercase/italic, numerals follow locale setting (Western digits by default for prices and references).
- Fluid type scale (clamp): Display 56–96, H1 40–64, H2 32–44, H3 24–30, H4 20–22, Body L 18, Body 16, Small 14, Caption 12. Line length 60–75 characters for editorial text.

## 5. Space, grid, shape, elevation
- Spacing scale (4 px base): 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160. Editorial sections use 96–160 vertical rhythm on desktop.
- Grid: 12 columns, max content width 1440 px, full-bleed imagery allowed; gutters 16 (mobile) / 24 / 32 px.
- Radius: 0–2 px on public imagery and buttons (sharp, editorial); 6 px for inputs and dashboard cards; 9999 only for pills/avatars. No heavily rounded cards.
- Elevation: borders before shadows. Two shadow levels only (menus/popovers, modals). No glassmorphism except an optional subtle header blur over the hero.

## 6. Imagery and video
- Photography: natural light, real places, human scale, no heavy filters. Aspect presets: hero 16:9 / 21:9, editorial portrait 4:5, card 3:2, banner 3:1, reel 9:16, square 1:1, OG 1.91:1 (the presets used by the media editor).
- Image overlays use a navy scrim (`navy-950` at 30–60 %) for text legibility, never a gradient in brand colours.
- Video: muted, looping only when ambient, controls available, paused under `prefers-reduced-motion`.

## 7. Motion
- Durations: 150 ms (UI feedback), 250 ms (menus, drawers), 600–900 ms (editorial reveals, hero). Easing: `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Allowed: subtle fade/translate on section entry (once), image scale ≤ 1.04 on hover, header background transition on scroll.
- Not allowed: animation on every element, parallax that moves text, auto-advancing carousels without pause controls.
- Everything respects `prefers-reduced-motion: reduce`.

## 8. Iconography
One outline icon set (Lucide, tree-shaken), 1.5 px stroke, `currentColor`. Directional icons (arrows, chevrons) flip in RTL. No multicoloured icons.

## 9. Components (Phase 1 library)
Button (primary navy, secondary outline, tertiary text link; sizes S/M/L), IconButton, Link, Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, DatePicker / DateRangePicker (locale-aware, Africa/Cairo), NumberStepper (pax), Modal, Drawer, Dropdown/Menu, Tooltip, Toast, Table (sortable, sticky header, responsive card mode, RTL), Tabs, Breadcrumbs, Pagination, Badge, StatusPill (booking/payment/translation statuses), Avatar, EmptyState, Skeleton, ErrorState, ConfirmDialog (with typed confirmation for destructive actions), FileUploader (drag-and-drop, progress, validation), ImageSelector (library picker with usage preset), PriceDisplay (Decimal + currency + "estimate" label), Stepper (booking and tailor-made flows).
Primitives built on React Aria Components (D-023), styled with Tailwind tokens. ImageSelector is built with the media library (Phase 6–7).

## 10. Experience-specific guidance
| | Public website | Customer portal | Dashboard |
|---|---|---|---|
| Density | Spacious, editorial | Comfortable | Compact (36–40 px rows) |
| Typography | Serif display + sans | Sans, one serif page title | Sans only |
| Colour | White/ivory with navy; imagery-led | White, navy accents | Grey-100 canvas, white panels, navy sidebar |
| Motion | Editorial reveals | Minimal | Functional only |
| Key patterns | Full-bleed hero, asymmetric splits, editorial lists, filmstrip reels | Booking timeline, status cards, clear CTAs | Data tables, filters, drawers for edit, command palette (later), status pills |

## 11. RTL rules
Tailwind logical utilities only (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). Mirrored: navigation order, drawers (open from the start side), breadcrumbs, steppers, carousels, table column order. Not mirrored: logos, media playback controls, phone numbers, booking references, numbers in prices, maps. Mixed-direction strings wrapped with `<bdi>`.
