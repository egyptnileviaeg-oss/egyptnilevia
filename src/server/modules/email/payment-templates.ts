import "server-only";
import type { Locale } from "@/i18n/config";
import { asLocale, layout, text, type RenderedEmail } from "./templates";

/** Payment emails to travellers in all 7 languages (Phase 9). */
export type PaymentEmailKind = "received" | "paid" | "rejected" | "refunded";

type PaymentCopy = {
  subject: Record<PaymentEmailKind, string>;
  intro: Record<PaymentEmailKind, string>;
  reference: string;
  amount: string;
  method: string;
  balance: string;
  note: string;
  action: string;
  signoff: string;
};

const copy: Record<Locale, PaymentCopy> = {
  en: {
    subject: {
      received: "Booking {ref}: we are checking your payment",
      paid: "Payment received for booking {ref}",
      rejected: "Booking {ref}: we could not confirm your payment",
      refunded: "Booking {ref}: your refund has been issued",
    },
    intro: {
      received:
        "Thank you. We have received your payment details and our team will check them, usually within one working day. Your booking stays reserved meanwhile.",
      paid: "Thank you. We have received your payment.",
      rejected:
        "We could not match your payment to this booking. Please check the details on the payment page and send them again, or contact us quoting your booking reference.",
      refunded:
        "We have issued a refund for your booking. Depending on your bank or payment provider, it can take 5 to 10 working days to appear.",
    },
    reference: "Booking reference",
    amount: "Amount",
    method: "Payment method",
    balance: "Still to pay",
    note: "Note from our team",
    action: "View payments and receipt",
    signoff: "The Egypt Nilevia team",
  },
  ar: {
    subject: {
      received: "الحجز {ref}: نراجع دفعتك",
      paid: "تم استلام الدفع للحجز {ref}",
      rejected: "الحجز {ref}: لم نتمكن من تأكيد دفعتك",
      refunded: "الحجز {ref}: تم إصدار المبلغ المسترد",
    },
    intro: {
      received:
        "شكرًا لك. تلقّينا تفاصيل دفعتك وسيراجعها فريقنا، عادةً خلال يوم عمل واحد. يبقى حجزك محفوظًا خلال ذلك.",
      paid: "شكرًا لك. تم استلام دفعتك.",
      rejected:
        "لم نتمكن من مطابقة دفعتك مع هذا الحجز. يُرجى مراجعة التفاصيل في صفحة الدفع وإرسالها مرة أخرى، أو التواصل معنا مع ذكر رقم الحجز.",
      refunded: "أصدرنا استردادًا لمبلغ حجزك. قد يستغرق ظهوره من 5 إلى 10 أيام عمل حسب البنك أو مزوّد الدفع.",
    },
    reference: "رقم الحجز",
    amount: "المبلغ",
    method: "طريقة الدفع",
    balance: "المتبقي للدفع",
    note: "ملاحظة من فريقنا",
    action: "عرض المدفوعات والإيصال",
    signoff: "فريق إيجيبت نيليفيا",
  },
  ru: {
    subject: {
      received: "Бронирование {ref}: мы проверяем ваш платёж",
      paid: "Оплата по бронированию {ref} получена",
      rejected: "Бронирование {ref}: не удалось подтвердить платёж",
      refunded: "Бронирование {ref}: возврат оформлен",
    },
    intro: {
      received:
        "Спасибо. Мы получили данные о платеже, и наша команда проверит их, как правило, в течение одного рабочего дня. Пока идёт проверка, бронирование остаётся за вами.",
      paid: "Спасибо. Мы получили вашу оплату.",
      rejected:
        "Нам не удалось сопоставить платёж с этим бронированием. Проверьте данные на странице оплаты и отправьте их ещё раз или свяжитесь с нами, указав номер бронирования.",
      refunded:
        "Мы оформили возврат по вашему бронированию. В зависимости от банка или платёжной системы средства поступят в течение 5–10 рабочих дней.",
    },
    reference: "Номер бронирования",
    amount: "Сумма",
    method: "Способ оплаты",
    balance: "Осталось оплатить",
    note: "Комментарий нашей команды",
    action: "Платежи и квитанция",
    signoff: "Команда Egypt Nilevia",
  },
  it: {
    subject: {
      received: "Prenotazione {ref}: stiamo verificando il pagamento",
      paid: "Pagamento ricevuto per la prenotazione {ref}",
      rejected: "Prenotazione {ref}: non è stato possibile confermare il pagamento",
      refunded: "Prenotazione {ref}: rimborso emesso",
    },
    intro: {
      received:
        "Grazie. Abbiamo ricevuto i dati del pagamento e il nostro team li verificherà, di solito entro un giorno lavorativo. Nel frattempo la prenotazione resta riservata.",
      paid: "Grazie. Abbiamo ricevuto il tuo pagamento.",
      rejected:
        "Non siamo riusciti ad abbinare il pagamento a questa prenotazione. Controlla i dati nella pagina di pagamento e inviali di nuovo, oppure contattaci indicando il codice di prenotazione.",
      refunded:
        "Abbiamo emesso un rimborso per la tua prenotazione. A seconda della banca o del servizio di pagamento, potrebbero servire da 5 a 10 giorni lavorativi perché sia visibile.",
    },
    reference: "Codice di prenotazione",
    amount: "Importo",
    method: "Metodo di pagamento",
    balance: "Ancora da pagare",
    note: "Nota del nostro team",
    action: "Vedi pagamenti e ricevuta",
    signoff: "Il team di Egypt Nilevia",
  },
  de: {
    subject: {
      received: "Buchung {ref}: Wir prüfen Ihre Zahlung",
      paid: "Zahlung für Buchung {ref} erhalten",
      rejected: "Buchung {ref}: Wir konnten Ihre Zahlung nicht bestätigen",
      refunded: "Buchung {ref}: Ihre Erstattung wurde veranlasst",
    },
    intro: {
      received:
        "Vielen Dank. Wir haben Ihre Zahlungsangaben erhalten; unser Team prüft sie in der Regel innerhalb eines Werktags. Ihre Buchung bleibt so lange reserviert.",
      paid: "Vielen Dank. Wir haben Ihre Zahlung erhalten.",
      rejected:
        "Wir konnten Ihre Zahlung dieser Buchung nicht zuordnen. Bitte prüfen Sie die Angaben auf der Zahlungsseite und senden Sie sie erneut, oder kontaktieren Sie uns unter Angabe Ihrer Buchungsnummer.",
      refunded:
        "Wir haben eine Erstattung für Ihre Buchung veranlasst. Je nach Bank oder Zahlungsdienst kann es 5 bis 10 Werktage dauern, bis sie sichtbar ist.",
    },
    reference: "Buchungsnummer",
    amount: "Betrag",
    method: "Zahlungsart",
    balance: "Noch zu zahlen",
    note: "Hinweis unseres Teams",
    action: "Zahlungen und Beleg ansehen",
    signoff: "Ihr Egypt-Nilevia-Team",
  },
  zh: {
    subject: {
      received: "预订 {ref}：我们正在核实您的付款",
      paid: "已收到预订 {ref} 的付款",
      rejected: "预订 {ref}：我们无法确认您的付款",
      refunded: "预订 {ref}：退款已发出",
    },
    intro: {
      received:
        "谢谢。我们已收到您的付款信息，团队通常会在一个工作日内完成核实。核实期间，您的预订将继续保留。",
      paid: "谢谢。我们已收到您的付款。",
      rejected: "我们无法将您的付款与此预订对应。请在付款页面核对信息后重新提交，或注明预订编号与我们联系。",
      refunded: "我们已为您的预订发出退款。根据银行或支付机构的不同，到账可能需要 5 至 10 个工作日。",
    },
    reference: "预订编号",
    amount: "金额",
    method: "付款方式",
    balance: "待付金额",
    note: "团队备注",
    action: "查看付款记录和收据",
    signoff: "Egypt Nilevia 团队",
  },
  es: {
    subject: {
      received: "Reserva {ref}: estamos comprobando tu pago",
      paid: "Pago recibido para la reserva {ref}",
      rejected: "Reserva {ref}: no hemos podido confirmar tu pago",
      refunded: "Reserva {ref}: hemos emitido tu reembolso",
    },
    intro: {
      received:
        "Gracias. Hemos recibido los datos de tu pago y nuestro equipo los comprobará, normalmente en un día laborable. Mientras tanto, tu reserva sigue guardada.",
      paid: "Gracias. Hemos recibido tu pago.",
      rejected:
        "No hemos podido asociar tu pago a esta reserva. Revisa los datos en la página de pago y envíalos de nuevo, o contacta con nosotros indicando el código de reserva.",
      refunded:
        "Hemos emitido un reembolso de tu reserva. Según tu banco o proveedor de pago, puede tardar entre 5 y 10 días laborables en aparecer.",
    },
    reference: "Código de reserva",
    amount: "Importe",
    method: "Forma de pago",
    balance: "Pendiente de pago",
    note: "Nota de nuestro equipo",
    action: "Ver pagos y recibo",
    signoff: "El equipo de Egypt Nilevia",
  },
  fr: {
    subject: {
      received: "Réservation {ref} : nous vérifions votre paiement",
      paid: "Paiement reçu pour la réservation {ref}",
      rejected: "Réservation {ref} : nous n'avons pas pu confirmer votre paiement",
      refunded: "Réservation {ref} : votre remboursement a été émis",
    },
    intro: {
      received: "Merci. Nous avons reçu les détails de votre paiement et notre équipe les vérifiera, généralement sous un jour ouvré. Votre réservation reste bloquée en attendant.",
      paid: "Merci. Nous avons bien reçu votre paiement.",
      rejected: "Nous n'avons pas pu rapprocher votre paiement de cette réservation. Vérifiez les détails sur la page de paiement et renvoyez-les, ou contactez-nous avec votre référence.",
      refunded: "Nous avons émis un remboursement pour votre réservation. Selon votre banque ou votre prestataire de paiement, il peut apparaître sous 5 à 10 jours ouvrés.",
    },
    reference: "Référence",
    amount: "Montant",
    method: "Moyen de paiement",
    balance: "Reste à payer",
    note: "Note de notre équipe",
    action: "Voir les paiements et le reçu",
    signoff: "L'équipe Egypt Nilevia",
  },
  pt: {
    subject: {
      received: "Reserva {ref}: estamos a verificar o seu pagamento",
      paid: "Pagamento recebido para a reserva {ref}",
      rejected: "Reserva {ref}: não conseguimos confirmar o seu pagamento",
      refunded: "Reserva {ref}: o seu reembolso foi emitido",
    },
    intro: {
      received: "Obrigado. Recebemos os dados do seu pagamento e a nossa equipa vai verificá-los, normalmente num dia útil. Entretanto, a sua reserva continua guardada.",
      paid: "Obrigado. Recebemos o seu pagamento.",
      rejected: "Não conseguimos associar o seu pagamento a esta reserva. Verifique os dados na página de pagamento e envie-os novamente, ou contacte-nos com o código da reserva.",
      refunded: "Emitimos um reembolso da sua reserva. Dependendo do seu banco ou fornecedor de pagamento, pode demorar 5 a 10 dias úteis a aparecer.",
    },
    reference: "Código da reserva",
    amount: "Valor",
    method: "Forma de pagamento",
    balance: "Por pagar",
    note: "Nota da nossa equipa",
    action: "Ver pagamentos e recibo",
    signoff: "A equipa Egypt Nilevia",
  },
  tr: {
    subject: {
      received: "{ref} numaralı rezervasyon: ödemenizi kontrol ediyoruz",
      paid: "{ref} numaralı rezervasyon için ödeme alındı",
      rejected: "{ref} numaralı rezervasyon: ödemenizi doğrulayamadık",
      refunded: "{ref} numaralı rezervasyon: iadeniz yapıldı",
    },
    intro: {
      received: "Teşekkürler. Ödeme bilgilerinizi aldık; ekibimiz genellikle bir iş günü içinde kontrol edecek. Bu sırada rezervasyonunuz ayrılmış durumda kalır.",
      paid: "Teşekkürler. Ödemenizi aldık.",
      rejected: "Ödemenizi bu rezervasyonla eşleştiremedik. Ödeme sayfasındaki bilgileri kontrol edip yeniden gönderin veya rezervasyon kodunuzla bize ulaşın.",
      refunded: "Rezervasyonunuz için iade yaptık. Bankanıza veya ödeme sağlayıcınıza göre hesabınıza yansıması 5–10 iş günü sürebilir.",
    },
    reference: "Rezervasyon kodu",
    amount: "Tutar",
    method: "Ödeme yöntemi",
    balance: "Kalan tutar",
    note: "Ekibimizden not",
    action: "Ödemeleri ve makbuzu gör",
    signoff: "Egypt Nilevia ekibi",
  },
};

export type PaymentEmailInput = {
  kind: PaymentEmailKind;
  locale: string;
  reference: string;
  amount: string;
  currency: string;
  methodLabel: string;
  balance: string | null;
  note: string | null;
  url: string;
};

export function renderPaymentEmail(input: PaymentEmailInput): RenderedEmail {
  const locale = asLocale(input.locale);
  const c = copy[locale];
  const tag = locale === "zh" ? "zh-Hans" : locale;
  const money = (v: string) =>
    new Intl.NumberFormat(tag, { style: "currency", currency: input.currency }).format(Number(v));
  const body = [
    c.intro[input.kind],
    `${c.reference}: ${input.reference}`,
    `${c.amount}: ${money(input.amount)}`,
    `${c.method}: ${input.methodLabel}`,
  ];
  if (input.balance && Number(input.balance) > 0 && input.kind !== "refunded")
    body.push(`${c.balance}: ${money(input.balance)}`);
  if (input.note && input.kind === "rejected") body.push(`${c.note}: ${input.note}`);
  const footer = [c.signoff];
  return {
    locale,
    subject: c.subject[input.kind].replace("{ref}", input.reference),
    html: layout(locale, body, { label: c.action, url: input.url }, footer),
    text: text(body, input.url, footer),
  };
}

/** English method names for emails when a method has no label in the traveller's language. */
export const METHOD_FALLBACK: Record<string, string> = {
  PAYPAL: "PayPal",
  BANK_TRANSFER: "Bank transfer",
  INSTAPAY: "InstaPay",
  VODAFONE_CASH: "Vodafone Cash",
  CASH_ON_SITE: "Cash",
};
