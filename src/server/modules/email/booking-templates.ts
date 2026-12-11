import "server-only";
import type { Locale } from "@/i18n/config";
import { asLocale, layout, text, type RenderedEmail } from "./templates";

/** Booking emails to travellers in all 7 languages (D-030), and the English notice to staff. */
type BookingCopy = {
  subjectConfirmed: string;
  subjectRequest: string;
  subjectAwaiting: string;
  subjectCancelled: string;
  introConfirmed: string;
  introRequest: string;
  introAwaiting: string;
  payNow: string;
  dueNote: string;
  payHeading: string;
  introCancelled: string;
  reference: string;
  experience: string;
  date: string;
  travellers: string;
  total: string;
  keepReference: string;
  action: string;
  signoff: string;
};

const copy: Record<Locale, BookingCopy> = {
  en: {
    subjectConfirmed: "Booking {ref} is confirmed",
    subjectRequest: "We have received your booking request {ref}",
    subjectAwaiting: "Booking {ref}: payment needed to confirm",
    subjectCancelled: "Booking {ref} has been cancelled",
    introConfirmed: "Thank you for booking with Egypt Nilevia. Your booking is confirmed.",
    introRequest:
      "Thank you for your booking request. Our team is checking availability and will confirm by email, usually within one working day.",
    introAwaiting:
      "Your places are reserved. The booking is confirmed once payment is received. Use the button below to pay online or to see the other ways to pay.",
    payNow: "Pay for your booking",
    dueNote: "Unpaid places are released on {due} (Cairo time).",
    payHeading: "How to pay",
    introCancelled:
      "Your booking has been cancelled. If you did not expect this, please contact us and quote your booking reference.",
    reference: "Booking reference",
    experience: "Experience",
    date: "Date",
    travellers: "Travellers",
    total: "Total",
    keepReference: "With your booking reference and email address you can check your booking at any time.",
    action: "Track your booking",
    signoff: "The Egypt Nilevia team",
  },
  ar: {
    subjectConfirmed: "تم تأكيد الحجز {ref}",
    subjectRequest: "تلقّينا طلب الحجز {ref}",
    subjectAwaiting: "الحجز {ref}: يلزم الدفع لتأكيده",
    subjectCancelled: "تم إلغاء الحجز {ref}",
    introConfirmed: "شكرًا لحجزك مع إيجيبت نيليفيا. تم تأكيد حجزك.",
    introRequest:
      "شكرًا لطلب الحجز. يتحقق فريقنا من توفر الأماكن وسيؤكد لك عبر البريد الإلكتروني، عادةً خلال يوم عمل واحد.",
    introAwaiting:
      "أماكنك محجوزة. يُؤكَّد الحجز بعد استلام الدفع. استخدم الزر أدناه للدفع عبر الإنترنت أو للاطلاع على طرق الدفع الأخرى.",
    payNow: "ادفع ثمن حجزك",
    dueNote: "تُلغى الأماكن غير المدفوعة في {due} (بتوقيت القاهرة).",
    payHeading: "طريقة الدفع",
    introCancelled: "تم إلغاء حجزك. إذا لم تكن تتوقع ذلك، يُرجى التواصل معنا وذكر رقم الحجز.",
    reference: "رقم الحجز",
    experience: "التجربة",
    date: "التاريخ",
    travellers: "المسافرون",
    total: "الإجمالي",
    keepReference: "يمكنك متابعة حجزك في أي وقت باستخدام رقم الحجز وبريدك الإلكتروني.",
    action: "متابعة حجزك",
    signoff: "فريق إيجيبت نيليفيا",
  },
  ru: {
    subjectConfirmed: "Бронирование {ref} подтверждено",
    subjectRequest: "Мы получили ваш запрос на бронирование {ref}",
    subjectAwaiting: "Бронирование {ref}: для подтверждения нужна оплата",
    subjectCancelled: "Бронирование {ref} отменено",
    introConfirmed: "Спасибо, что выбрали Egypt Nilevia. Ваше бронирование подтверждено.",
    introRequest:
      "Спасибо за запрос на бронирование. Наша команда проверяет наличие мест и подтвердит бронирование по электронной почте, как правило, в течение одного рабочего дня.",
    introAwaiting:
      "Места за вами закреплены. Бронирование будет подтверждено после оплаты. Нажмите кнопку ниже, чтобы оплатить онлайн или выбрать другой способ оплаты.",
    payNow: "Оплатить бронирование",
    dueNote: "Неоплаченные места освобождаются {due} (по каирскому времени).",
    payHeading: "Как оплатить",
    introCancelled:
      "Ваше бронирование отменено. Если вы этого не ожидали, свяжитесь с нами и укажите номер бронирования.",
    reference: "Номер бронирования",
    experience: "Программа",
    date: "Дата",
    travellers: "Путешественники",
    total: "Итого",
    keepReference:
      "По номеру бронирования и адресу электронной почты вы можете проверить бронирование в любое время.",
    action: "Проверить бронирование",
    signoff: "Команда Egypt Nilevia",
  },
  it: {
    subjectConfirmed: "La prenotazione {ref} è confermata",
    subjectRequest: "Abbiamo ricevuto la tua richiesta di prenotazione {ref}",
    subjectAwaiting: "Prenotazione {ref}: serve il pagamento per confermarla",
    subjectCancelled: "La prenotazione {ref} è stata annullata",
    introConfirmed: "Grazie per aver prenotato con Egypt Nilevia. La tua prenotazione è confermata.",
    introRequest:
      "Grazie per la tua richiesta di prenotazione. Il nostro team sta verificando la disponibilità e ti darà conferma via email, di solito entro un giorno lavorativo.",
    introAwaiting:
      "I tuoi posti sono riservati. La prenotazione sarà confermata alla ricezione del pagamento. Usa il pulsante qui sotto per pagare online o per vedere gli altri metodi di pagamento.",
    payNow: "Paga la prenotazione",
    dueNote: "I posti non pagati vengono rilasciati il {due} (ora del Cairo).",
    payHeading: "Come pagare",
    introCancelled:
      "La tua prenotazione è stata annullata. Se non te lo aspettavi, contattaci indicando il codice di prenotazione.",
    reference: "Codice di prenotazione",
    experience: "Esperienza",
    date: "Data",
    travellers: "Viaggiatori",
    total: "Totale",
    keepReference:
      "Con il codice di prenotazione e il tuo indirizzo email puoi controllare la prenotazione in qualsiasi momento.",
    action: "Controlla la prenotazione",
    signoff: "Il team di Egypt Nilevia",
  },
  de: {
    subjectConfirmed: "Buchung {ref} ist bestätigt",
    subjectRequest: "Wir haben Ihre Buchungsanfrage {ref} erhalten",
    subjectAwaiting: "Buchung {ref}: Zahlung zur Bestätigung erforderlich",
    subjectCancelled: "Buchung {ref} wurde storniert",
    introConfirmed: "Vielen Dank für Ihre Buchung bei Egypt Nilevia. Ihre Buchung ist bestätigt.",
    introRequest:
      "Vielen Dank für Ihre Buchungsanfrage. Unser Team prüft die Verfügbarkeit und bestätigt per E-Mail, in der Regel innerhalb eines Werktages.",
    introAwaiting:
      "Ihre Plätze sind reserviert. Die Buchung wird nach Zahlungseingang bestätigt. Über die Schaltfläche unten können Sie online bezahlen oder die anderen Zahlungsarten ansehen.",
    payNow: "Buchung bezahlen",
    dueNote: "Nicht bezahlte Plätze werden am {due} (Kairoer Zeit) freigegeben.",
    payHeading: "So bezahlen Sie",
    introCancelled:
      "Ihre Buchung wurde storniert. Falls Sie das nicht erwartet haben, kontaktieren Sie uns bitte unter Angabe Ihrer Buchungsnummer.",
    reference: "Buchungsnummer",
    experience: "Erlebnis",
    date: "Datum",
    travellers: "Reisende",
    total: "Gesamt",
    keepReference: "Mit Buchungsnummer und E-Mail-Adresse können Sie Ihre Buchung jederzeit abrufen.",
    action: "Buchung abrufen",
    signoff: "Ihr Team von Egypt Nilevia",
  },
  zh: {
    subjectConfirmed: "预订 {ref} 已确认",
    subjectRequest: "我们已收到您的预订申请 {ref}",
    subjectAwaiting: "预订 {ref}：付款后即可确认",
    subjectCancelled: "预订 {ref} 已取消",
    introConfirmed: "感谢您预订 Egypt Nilevia 的行程。您的预订已确认。",
    introRequest: "感谢您的预订申请。我们的团队正在核实名额，通常会在一个工作日内通过电子邮件确认。",
    introAwaiting: "您的名额已为您保留。收到付款后预订即告确认。请点击下方按钮在线付款，或查看其他付款方式。",
    payNow: "支付预订费用",
    dueNote: "未付款的名额将于 {due}（开罗时间）释放。",
    payHeading: "付款方式",
    introCancelled: "您的预订已取消。如有疑问，请联系我们并提供预订编号。",
    reference: "预订编号",
    experience: "行程",
    date: "日期",
    travellers: "出行人数",
    total: "总计",
    keepReference: "凭预订编号和电子邮箱地址，您可以随时查询预订。",
    action: "查询预订",
    signoff: "Egypt Nilevia 团队",
  },
  es: {
    subjectConfirmed: "La reserva {ref} está confirmada",
    subjectRequest: "Hemos recibido tu solicitud de reserva {ref}",
    subjectAwaiting: "Reserva {ref}: falta el pago para confirmarla",
    subjectCancelled: "La reserva {ref} ha sido cancelada",
    introConfirmed: "Gracias por reservar con Egypt Nilevia. Tu reserva está confirmada.",
    introRequest:
      "Gracias por tu solicitud de reserva. Nuestro equipo está comprobando la disponibilidad y te la confirmará por correo electrónico, normalmente en un día laborable.",
    introAwaiting:
      "Tus plazas están reservadas. La reserva se confirma al recibir el pago. Usa el botón de abajo para pagar en línea o ver las otras formas de pago.",
    payNow: "Pagar la reserva",
    dueNote: "Las plazas sin pagar se liberan el {due} (hora de El Cairo).",
    payHeading: "Cómo pagar",
    introCancelled:
      "Tu reserva ha sido cancelada. Si no lo esperabas, contacta con nosotros indicando tu código de reserva.",
    reference: "Código de reserva",
    experience: "Experiencia",
    date: "Fecha",
    travellers: "Viajeros",
    total: "Total",
    keepReference:
      "Con tu código de reserva y tu correo electrónico puedes consultar la reserva en cualquier momento.",
    action: "Consultar la reserva",
    signoff: "El equipo de Egypt Nilevia",
  },
  fr: {
    subjectConfirmed: "La réservation {ref} est confirmée",
    subjectRequest: "Nous avons reçu votre demande de réservation {ref}",
    subjectAwaiting: "Réservation {ref} : paiement attendu pour la confirmer",
    subjectCancelled: "La réservation {ref} a été annulée",
    introConfirmed: "Merci d'avoir réservé avec Egypt Nilevia. Votre réservation est confirmée.",
    introRequest:
      "Merci pour votre demande de réservation. Notre équipe vérifie la disponibilité et vous confirmera par e-mail, généralement sous un jour ouvré.",
    introAwaiting:
      "Vos places sont bloquées. La réservation est confirmée dès réception du paiement. Utilisez le bouton ci-dessous pour payer en ligne ou voir les autres moyens de paiement.",
    payNow: "Payer la réservation",
    dueNote: "Les places non payées sont libérées le {due} (heure du Caire).",
    payHeading: "Comment payer",
    introCancelled:
      "Votre réservation a été annulée. Si vous ne vous y attendiez pas, contactez-nous en indiquant votre référence.",
    reference: "Référence",
    experience: "Expérience",
    date: "Date",
    travellers: "Voyageurs",
    total: "Total",
    keepReference:
      "Avec votre référence et votre adresse e-mail, vous pouvez consulter votre réservation à tout moment.",
    action: "Consulter la réservation",
    signoff: "L'équipe Egypt Nilevia",
  },
  pt: {
    subjectConfirmed: "A reserva {ref} está confirmada",
    subjectRequest: "Recebemos o seu pedido de reserva {ref}",
    subjectAwaiting: "Reserva {ref}: falta o pagamento para a confirmar",
    subjectCancelled: "A reserva {ref} foi cancelada",
    introConfirmed: "Obrigado por reservar com a Egypt Nilevia. A sua reserva está confirmada.",
    introRequest:
      "Obrigado pelo seu pedido de reserva. A nossa equipa está a verificar a disponibilidade e confirmará por e-mail, normalmente num dia útil.",
    introAwaiting:
      "Os seus lugares estão guardados. A reserva fica confirmada quando recebermos o pagamento. Use o botão abaixo para pagar online ou ver as outras formas de pagamento.",
    payNow: "Pagar a reserva",
    dueNote: "Os lugares não pagos são libertados a {due} (hora do Cairo).",
    payHeading: "Como pagar",
    introCancelled:
      "A sua reserva foi cancelada. Se não esperava isto, contacte-nos indicando o código da reserva.",
    reference: "Código da reserva",
    experience: "Experiência",
    date: "Data",
    travellers: "Viajantes",
    total: "Total",
    keepReference: "Com o código da reserva e o seu e-mail pode consultar a reserva a qualquer momento.",
    action: "Consultar a reserva",
    signoff: "A equipa Egypt Nilevia",
  },
  tr: {
    subjectConfirmed: "{ref} numaralı rezervasyon onaylandı",
    subjectRequest: "{ref} numaralı rezervasyon talebinizi aldık",
    subjectAwaiting: "{ref} numaralı rezervasyon: onay için ödeme bekleniyor",
    subjectCancelled: "{ref} numaralı rezervasyon iptal edildi",
    introConfirmed:
      "Egypt Nilevia ile rezervasyon yaptığınız için teşekkür ederiz. Rezervasyonunuz onaylandı.",
    introRequest:
      "Rezervasyon talebiniz için teşekkürler. Ekibimiz müsaitliği kontrol ediyor ve genellikle bir iş günü içinde e-postayla onaylayacak.",
    introAwaiting:
      "Yerleriniz ayrıldı. Rezervasyon, ödeme alındığında onaylanır. Çevrimiçi ödemek veya diğer ödeme yollarını görmek için aşağıdaki düğmeyi kullanın.",
    payNow: "Rezervasyonu öde",
    dueNote: "Ödenmeyen yerler {due} tarihinde (Kahire saati) serbest bırakılır.",
    payHeading: "Nasıl ödenir",
    introCancelled: "Rezervasyonunuz iptal edildi. Bunu beklemiyorsanız rezervasyon kodunuzla bize ulaşın.",
    reference: "Rezervasyon kodu",
    experience: "Deneyim",
    date: "Tarih",
    travellers: "Yolcular",
    total: "Toplam",
    keepReference:
      "Rezervasyon kodunuz ve e-posta adresinizle rezervasyonunuzu istediğiniz zaman görüntüleyebilirsiniz.",
    action: "Rezervasyonu görüntüle",
    signoff: "Egypt Nilevia ekibi",
  },
};

export type BookingEmailKind = "confirmed" | "request" | "awaiting" | "cancelled";

export type BookingEmailInput = {
  kind: BookingEmailKind;
  locale: string;
  reference: string;
  title: string;
  travelDate: string; // "YYYY-MM-DD"
  startTime: string | null; // Cairo "HH:mm"
  travellers: number;
  total: string;
  currency: string;
  paymentDueAt: Date | null;
  trackUrl: string;
  /** Pay page link; used as the button of the "awaiting" email. */
  payUrl?: string;
  /** Details of the way to pay the traveller chose (account numbers, phone numbers); "awaiting" only. */
  paymentDetails?: string[];
};

const fill = (s: string, values: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

export function renderBookingEmail(input: BookingEmailInput): RenderedEmail {
  const locale = asLocale(input.locale);
  const c = copy[locale];
  const tag = locale === "zh" ? "zh-Hans" : locale;
  const date =
    new Intl.DateTimeFormat(tag, { dateStyle: "full", timeZone: "UTC" }).format(
      new Date(`${input.travelDate}T00:00:00Z`),
    ) + (input.startTime ? `, ${input.startTime}` : "");
  const total = new Intl.NumberFormat(tag, { style: "currency", currency: input.currency }).format(
    Number(input.total),
  );
  const subject = {
    confirmed: c.subjectConfirmed,
    request: c.subjectRequest,
    awaiting: c.subjectAwaiting,
    cancelled: c.subjectCancelled,
  }[input.kind];
  const intro = {
    confirmed: c.introConfirmed,
    request: c.introRequest,
    awaiting: c.introAwaiting,
    cancelled: c.introCancelled,
  }[input.kind];
  const body = [
    intro,
    `${c.reference}: ${input.reference}`,
    `${c.experience}: ${input.title}`,
    `${c.date}: ${date}`,
    `${c.travellers}: ${input.travellers}`,
    `${c.total}: ${total}`,
  ];
  if (input.kind === "awaiting" && input.paymentDueAt) {
    const due = new Intl.DateTimeFormat(tag, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Cairo",
    }).format(input.paymentDueAt);
    body.push(fill(c.dueNote, { due }));
  }
  if (input.kind !== "cancelled" && input.paymentDetails?.length)
    body.push(`${c.payHeading}:`, ...input.paymentDetails);
  const footer = input.kind === "cancelled" ? [c.signoff] : [c.keepReference, c.signoff];
  const action =
    input.kind === "awaiting" && input.payUrl
      ? { label: c.payNow, url: input.payUrl }
      : { label: c.action, url: input.trackUrl };
  return {
    locale,
    subject: fill(subject, { ref: input.reference }),
    html: layout(locale, body, action, footer),
    text: text(body, action.url, footer),
  };
}

/** Staff notice (English, like the dashboard). Names and contact details stay in the dashboard. */
export function renderStaffBookingNotice(input: {
  reference: string;
  status: string;
  title: string;
  travelDate: string;
  travellers: number;
  url: string;
}): RenderedEmail {
  const kind = input.status === "PENDING" ? "booking request" : "booking";
  const body = [
    `New ${kind} ${input.reference}: ${input.title}, ${input.travelDate}, ${input.travellers} traveller(s).`,
    input.status === "PENDING"
      ? "Check availability and confirm or decline it in the dashboard."
      : `Status: ${input.status}.`,
  ];
  return {
    locale: "en",
    subject: `New ${kind} ${input.reference} on egyptnilevia.com`,
    html: layout("en", body, { label: "Open booking", url: input.url }, ["Egypt Nilevia"]),
    text: text(body, input.url, ["Egypt Nilevia"]),
  };
}
