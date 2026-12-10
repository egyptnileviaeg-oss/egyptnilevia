import "server-only";
import type { Locale } from "@/i18n/config";
import { asLocale, layout, text, type RenderedEmail } from "./templates";

/** Website emails: enquiry acknowledgement and newsletter confirmation, in all 7 languages (D-030). */
type PublicCopy = {
  enquirySubject: string;
  enquiryIntro: string;
  enquiryNext: string;
  enquiryAction: string;
  newsletterSubject: string;
  newsletterIntro: string;
  newsletterAction: string;
  newsletterIgnore: string;
  unsubscribeNote: string;
  signoff: string;
};

const copy: Record<Locale, PublicCopy> = {
  en: {
    enquirySubject: "We have received your enquiry",
    enquiryIntro: "Thank you for writing to Egypt Nilevia. Your message has reached our travel team.",
    enquiryNext:
      "We read every enquiry personally and will reply by your preferred contact method, usually within one working day.",
    enquiryAction: "Visit Egypt Nilevia",
    newsletterSubject: "Please confirm your subscription",
    newsletterIntro:
      "Thank you for your interest in the Egypt Nilevia newsletter. Please confirm your subscription.",
    newsletterAction: "Confirm subscription",
    newsletterIgnore:
      "If you did not ask to subscribe, ignore this email and you will not hear from us again.",
    unsubscribeNote: "You can unsubscribe at any time with the link in every newsletter.",
    signoff: "The Egypt Nilevia team",
  },
  ar: {
    enquirySubject: "تلقّينا استفسارك",
    enquiryIntro: "شكرًا لتواصلك مع إيجيبت نيليفيا. وصلت رسالتك إلى فريق الرحلات لدينا.",
    enquiryNext: "نقرأ كل استفسار بعناية، وسنرد عليك عبر وسيلة التواصل التي اخترتها، عادةً خلال يوم عمل واحد.",
    enquiryAction: "زيارة إيجيبت نيليفيا",
    newsletterSubject: "يُرجى تأكيد اشتراكك",
    newsletterIntro: "شكرًا لاهتمامك بالنشرة البريدية لإيجيبت نيليفيا. يُرجى تأكيد اشتراكك.",
    newsletterAction: "تأكيد الاشتراك",
    newsletterIgnore: "إذا لم تطلب الاشتراك، تجاهل هذه الرسالة ولن تصلك منا رسائل أخرى.",
    unsubscribeNote: "يمكنك إلغاء الاشتراك في أي وقت عبر الرابط الموجود في كل نشرة.",
    signoff: "فريق إيجيبت نيليفيا",
  },
  ru: {
    enquirySubject: "Мы получили ваш запрос",
    enquiryIntro: "Спасибо, что написали в Egypt Nilevia. Ваше сообщение передано нашей команде.",
    enquiryNext:
      "Мы внимательно читаем каждый запрос и ответим удобным для вас способом, как правило, в течение одного рабочего дня.",
    enquiryAction: "Перейти на сайт Egypt Nilevia",
    newsletterSubject: "Подтвердите подписку",
    newsletterIntro: "Спасибо за интерес к рассылке Egypt Nilevia. Пожалуйста, подтвердите подписку.",
    newsletterAction: "Подтвердить подписку",
    newsletterIgnore:
      "Если вы не подписывались, просто проигнорируйте это письмо — больше мы вам не напишем.",
    unsubscribeNote: "Отписаться можно в любой момент по ссылке в каждом письме рассылки.",
    signoff: "Команда Egypt Nilevia",
  },
  it: {
    enquirySubject: "Abbiamo ricevuto la tua richiesta",
    enquiryIntro:
      "Grazie per aver scritto a Egypt Nilevia. Il tuo messaggio è arrivato al nostro team di viaggio.",
    enquiryNext:
      "Leggiamo personalmente ogni richiesta e ti risponderemo con il mezzo che preferisci, di solito entro un giorno lavorativo.",
    enquiryAction: "Visita Egypt Nilevia",
    newsletterSubject: "Conferma la tua iscrizione",
    newsletterIntro: "Grazie per l'interesse per la newsletter di Egypt Nilevia. Conferma la tua iscrizione.",
    newsletterAction: "Conferma iscrizione",
    newsletterIgnore: "Se non hai chiesto l'iscrizione, ignora questa email: non riceverai altri messaggi.",
    unsubscribeNote: "Puoi annullare l'iscrizione in qualsiasi momento dal link presente in ogni newsletter.",
    signoff: "Il team di Egypt Nilevia",
  },
  de: {
    enquirySubject: "Wir haben Ihre Anfrage erhalten",
    enquiryIntro:
      "Vielen Dank für Ihre Nachricht an Egypt Nilevia. Sie ist bei unserem Reiseteam angekommen.",
    enquiryNext:
      "Wir lesen jede Anfrage persönlich und antworten Ihnen auf dem gewünschten Weg, in der Regel innerhalb eines Werktags.",
    enquiryAction: "Egypt Nilevia besuchen",
    newsletterSubject: "Bitte bestätigen Sie Ihr Abonnement",
    newsletterIntro:
      "Danke für Ihr Interesse am Newsletter von Egypt Nilevia. Bitte bestätigen Sie Ihr Abonnement.",
    newsletterAction: "Abonnement bestätigen",
    newsletterIgnore:
      "Wenn Sie sich nicht angemeldet haben, ignorieren Sie diese E-Mail. Sie erhalten dann keine weiteren Nachrichten.",
    unsubscribeNote: "Sie können sich jederzeit über den Link in jedem Newsletter abmelden.",
    signoff: "Ihr Egypt-Nilevia-Team",
  },
  zh: {
    enquirySubject: "我们已收到您的咨询",
    enquiryIntro: "感谢您联系 Egypt Nilevia。您的留言已转交我们的旅行团队。",
    enquiryNext: "我们会认真阅读每一条咨询，并通过您选择的联系方式回复，通常在一个工作日内。",
    enquiryAction: "访问 Egypt Nilevia",
    newsletterSubject: "请确认您的订阅",
    newsletterIntro: "感谢您关注 Egypt Nilevia 通讯，请确认您的订阅。",
    newsletterAction: "确认订阅",
    newsletterIgnore: "如果您并未申请订阅，请忽略此邮件，我们不会再给您发送邮件。",
    unsubscribeNote: "您可以随时通过每期通讯中的链接退订。",
    signoff: "Egypt Nilevia 团队",
  },
  es: {
    enquirySubject: "Hemos recibido tu consulta",
    enquiryIntro:
      "Gracias por escribir a Egypt Nilevia. Tu mensaje ya está en manos de nuestro equipo de viajes.",
    enquiryNext:
      "Leemos cada consulta personalmente y te responderemos por el medio que prefieras, normalmente en un día laborable.",
    enquiryAction: "Visitar Egypt Nilevia",
    newsletterSubject: "Confirma tu suscripción",
    newsletterIntro: "Gracias por tu interés en el boletín de Egypt Nilevia. Confirma tu suscripción.",
    newsletterAction: "Confirmar suscripción",
    newsletterIgnore: "Si no pediste suscribirte, ignora este correo y no volverás a saber de nosotros.",
    unsubscribeNote: "Puedes darte de baja en cualquier momento desde el enlace de cada boletín.",
    signoff: "El equipo de Egypt Nilevia",
  },
  fr: {
    enquirySubject: "Nous avons bien reçu votre demande",
    enquiryIntro: "Merci d'avoir écrit à Egypt Nilevia. Votre message est entre les mains de notre équipe voyage.",
    enquiryNext: "Nous lisons chaque demande personnellement et vous répondrons par le moyen de votre choix, généralement sous un jour ouvré.",
    enquiryAction: "Visiter Egypt Nilevia",
    newsletterSubject: "Confirmez votre inscription",
    newsletterIntro: "Merci de votre intérêt pour la newsletter d'Egypt Nilevia. Veuillez confirmer votre inscription.",
    newsletterAction: "Confirmer l'inscription",
    newsletterIgnore: "Si vous n'avez pas demandé cette inscription, ignorez cet e-mail : vous ne recevrez plus rien de notre part.",
    unsubscribeNote: "Vous pouvez vous désabonner à tout moment grâce au lien présent dans chaque newsletter.",
    signoff: "L'équipe Egypt Nilevia",
  },
  pt: {
    enquirySubject: "Recebemos o seu pedido",
    enquiryIntro: "Obrigado por escrever à Egypt Nilevia. A sua mensagem já está com a nossa equipa de viagens.",
    enquiryNext: "Lemos cada pedido pessoalmente e responderemos pelo meio que preferir, normalmente num dia útil.",
    enquiryAction: "Visitar a Egypt Nilevia",
    newsletterSubject: "Confirme a sua subscrição",
    newsletterIntro: "Obrigado pelo seu interesse na newsletter da Egypt Nilevia. Confirme a sua subscrição.",
    newsletterAction: "Confirmar subscrição",
    newsletterIgnore: "Se não pediu esta subscrição, ignore este e-mail e não voltará a receber notícias nossas.",
    unsubscribeNote: "Pode cancelar a subscrição a qualquer momento através do link em cada newsletter.",
    signoff: "A equipa Egypt Nilevia",
  },
  tr: {
    enquirySubject: "Talebinizi aldık",
    enquiryIntro: "Egypt Nilevia'ya yazdığınız için teşekkür ederiz. Mesajınız seyahat ekibimize ulaştı.",
    enquiryNext: "Her talebi bizzat okuyor ve tercih ettiğiniz yolla, genellikle bir iş günü içinde yanıt veriyoruz.",
    enquiryAction: "Egypt Nilevia'yı ziyaret et",
    newsletterSubject: "Aboneliğinizi onaylayın",
    newsletterIntro: "Egypt Nilevia bültenine gösterdiğiniz ilgi için teşekkürler. Lütfen aboneliğinizi onaylayın.",
    newsletterAction: "Aboneliği onayla",
    newsletterIgnore: "Abonelik talebinde bulunmadıysanız bu e-postayı dikkate almayın; sizden bir daha haber almayacağız.",
    unsubscribeNote: "Her bültendeki bağlantıdan istediğiniz zaman abonelikten çıkabilirsiniz.",
    signoff: "Egypt Nilevia ekibi",
  },
};

export function renderEnquiryReceived(localeValue: string, siteUrl: string): RenderedEmail {
  const locale = asLocale(localeValue);
  const c = copy[locale];
  const body = [c.enquiryIntro, c.enquiryNext];
  return {
    locale,
    subject: c.enquirySubject,
    html: layout(locale, body, { label: c.enquiryAction, url: siteUrl }, [c.signoff]),
    text: text(body, siteUrl, [c.signoff]),
  };
}

export function renderNewsletterConfirm(localeValue: string, url: string): RenderedEmail {
  const locale = asLocale(localeValue);
  const c = copy[locale];
  const footer = [c.newsletterIgnore, c.unsubscribeNote, c.signoff];
  return {
    locale,
    subject: c.newsletterSubject,
    html: layout(locale, [c.newsletterIntro], { label: c.newsletterAction, url }, footer),
    text: text([c.newsletterIntro], url, footer),
  };
}

/** Staff notification (English, like the dashboard). Contains no message text: details stay in the dashboard. */
export function renderStaffEnquiryNotice(input: { type: string; name: string; url: string }): RenderedEmail {
  const kind = input.type === "TAILOR_MADE" ? "tailor-made journey request" : "contact enquiry";
  const body = [`New ${kind} from ${input.name}.`, "Open it in the dashboard to reply."];
  return {
    locale: "en",
    subject: `New ${kind} on egyptnilevia.com`,
    html: layout("en", body, { label: "Open enquiry", url: input.url }, ["Egypt Nilevia"]),
    text: text(body, input.url, ["Egypt Nilevia"]),
  };
}
