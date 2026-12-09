import "server-only";
import type { Locale } from "@/i18n/config";
import { asLocale, layout, text, type RenderedEmail } from "./templates";

/** Customer portal emails in all 7 languages (D-030), and the English notice to staff. */
type SupportCopy = { subject: string; intro: string; action: string; signoff: string };

const copy: Record<Locale, SupportCopy> = {
  en: {
    subject: "New reply to your request {ref}",
    intro:
      "Our team has replied to your request “{subject}”. Sign in to your account to read the reply and answer.",
    action: "Read the reply",
    signoff: "The Egypt Nilevia team",
  },
  ar: {
    subject: "رد جديد على طلبك {ref}",
    intro: "ردّ فريقنا على طلبك «{subject}». سجّل الدخول إلى حسابك لقراءة الرد والإجابة عليه.",
    action: "اقرأ الرد",
    signoff: "فريق إيجيبت نيليفيا",
  },
  ru: {
    subject: "Новый ответ на ваш запрос {ref}",
    intro:
      "Наша команда ответила на ваш запрос «{subject}». Войдите в личный кабинет, чтобы прочитать ответ и написать нам.",
    action: "Прочитать ответ",
    signoff: "Команда Egypt Nilevia",
  },
  it: {
    subject: "Nuova risposta alla tua richiesta {ref}",
    intro:
      "Il nostro team ha risposto alla tua richiesta «{subject}». Accedi al tuo account per leggere la risposta e rispondere.",
    action: "Leggi la risposta",
    signoff: "Il team di Egypt Nilevia",
  },
  de: {
    subject: "Neue Antwort auf Ihre Anfrage {ref}",
    intro:
      "Unser Team hat auf Ihre Anfrage „{subject}“ geantwortet. Melden Sie sich in Ihrem Konto an, um die Antwort zu lesen und zu antworten.",
    action: "Antwort lesen",
    signoff: "Ihr Team von Egypt Nilevia",
  },
  zh: {
    subject: "您的咨询 {ref} 有新回复",
    intro: "我们的团队已回复您的咨询“{subject}”。请登录您的账户查看回复并继续沟通。",
    action: "查看回复",
    signoff: "Egypt Nilevia 团队",
  },
  es: {
    subject: "Nueva respuesta a tu solicitud {ref}",
    intro:
      "Nuestro equipo ha respondido a tu solicitud «{subject}». Inicia sesión en tu cuenta para leer la respuesta y contestar.",
    action: "Leer la respuesta",
    signoff: "El equipo de Egypt Nilevia",
  },
  fr: {
    subject: "Nouvelle réponse à votre demande {ref}",
    intro: "Notre équipe a répondu à votre demande « {subject} ». Connectez-vous à votre compte pour lire la réponse et répondre.",
    action: "Lire la réponse",
    signoff: "L'équipe Egypt Nilevia",
  },
  pt: {
    subject: "Nova resposta ao seu pedido {ref}",
    intro: "A nossa equipa respondeu ao seu pedido “{subject}”. Inicie sessão na sua conta para ler a resposta e responder.",
    action: "Ler a resposta",
    signoff: "A equipa Egypt Nilevia",
  },
  tr: {
    subject: "{ref} numaralı talebinize yeni yanıt",
    intro: "Ekibimiz “{subject}” talebinizi yanıtladı. Yanıtı okumak ve cevap vermek için hesabınıza giriş yapın.",
    action: "Yanıtı oku",
    signoff: "Egypt Nilevia ekibi",
  },
};

const fill = (s: string, values: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

/** Sent when staff reply. The reply itself stays in the account, behind sign-in. */
export function renderSupportReply(input: {
  locale: string;
  reference: string;
  subject: string;
  url: string;
}): RenderedEmail {
  const locale = asLocale(input.locale);
  const c = copy[locale];
  const body = [fill(c.intro, { subject: input.subject })];
  return {
    locale,
    subject: fill(c.subject, { ref: input.reference }),
    html: layout(locale, body, { label: c.action, url: input.url }, [c.signoff]),
    text: text(body, input.url, [c.signoff]),
  };
}

const KIND_LABEL: Record<string, string> = {
  GENERAL: "support request",
  BOOKING: "question about a booking",
  CANCELLATION: "cancellation request",
  DELETION: "account deletion request",
};

/** Staff notice (English). The message text stays in the dashboard. */
export function renderStaffSupportNotice(input: {
  reference: string;
  kind: string;
  isNew: boolean;
  url: string;
}): RenderedEmail {
  const what = KIND_LABEL[input.kind] ?? "support request";
  const body = [
    input.isNew
      ? `A customer sent a new ${what} (${input.reference}).`
      : `The customer replied to ${input.reference} (${what}).`,
    "Read and answer it in the dashboard.",
  ];
  return {
    locale: "en",
    subject: input.isNew ? `New ${what} ${input.reference}` : `Customer reply on ${input.reference}`,
    html: layout("en", body, { label: "Open request", url: input.url }, ["Egypt Nilevia"]),
    text: text(body, input.url, ["Egypt Nilevia"]),
  };
}
