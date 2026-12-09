import "server-only";
import { isLocale, localeInfo, type Locale } from "@/i18n/config";
import { env } from "@/server/env";

/**
 * Transactional email copy (D-025/D-030: Claude-written translations, approved by the owner as final).
 * Editable templates in the database replace these in Phase 7; keys stay the same.
 */
type AccountCopy = {
  verifySubject: string;
  verifyIntro: string;
  verifyAction: string;
  resetSubject: string;
  resetIntro: string;
  resetAction: string;
  ignore: string;
  expires: string;
  signoff: string;
};

const accountCopy: Record<Locale, AccountCopy> = {
  en: {
    verifySubject: "Confirm your email address",
    verifyIntro: "Welcome to Egypt Nilevia. Please confirm your email address to activate your account.",
    verifyAction: "Confirm email address",
    resetSubject: "Reset your password",
    resetIntro: "We received a request to reset the password for your Egypt Nilevia account.",
    resetAction: "Choose a new password",
    ignore: "If you did not request this, you can ignore this email. Your account stays as it is.",
    expires: "This link expires in {hours} hours.",
    signoff: "The Egypt Nilevia team",
  },
  ar: {
    verifySubject: "تأكيد عنوان بريدك الإلكتروني",
    verifyIntro: "مرحبًا بك في إيجيبت نيليفيا. يُرجى تأكيد عنوان بريدك الإلكتروني لتفعيل حسابك.",
    verifyAction: "تأكيد البريد الإلكتروني",
    resetSubject: "إعادة تعيين كلمة المرور",
    resetIntro: "تلقّينا طلبًا لإعادة تعيين كلمة المرور الخاصة بحسابك في إيجيبت نيليفيا.",
    resetAction: "اختيار كلمة مرور جديدة",
    ignore: "إذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة. سيبقى حسابك كما هو.",
    expires: "تنتهي صلاحية هذا الرابط خلال {hours} ساعة.",
    signoff: "فريق إيجيبت نيليفيا",
  },
  ru: {
    verifySubject: "Подтвердите адрес электронной почты",
    verifyIntro:
      "Добро пожаловать в Egypt Nilevia. Подтвердите, пожалуйста, адрес электронной почты, чтобы активировать аккаунт.",
    verifyAction: "Подтвердить адрес",
    resetSubject: "Сброс пароля",
    resetIntro: "Мы получили запрос на сброс пароля для вашего аккаунта Egypt Nilevia.",
    resetAction: "Задать новый пароль",
    ignore:
      "Если вы не отправляли этот запрос, просто проигнорируйте письмо. С вашим аккаунтом ничего не изменится.",
    expires: "Ссылка действительна {hours} ч.",
    signoff: "Команда Egypt Nilevia",
  },
  it: {
    verifySubject: "Conferma il tuo indirizzo email",
    verifyIntro: "Benvenuto in Egypt Nilevia. Conferma il tuo indirizzo email per attivare il tuo account.",
    verifyAction: "Conferma indirizzo email",
    resetSubject: "Reimposta la password",
    resetIntro:
      "Abbiamo ricevuto una richiesta di reimpostazione della password del tuo account Egypt Nilevia.",
    resetAction: "Scegli una nuova password",
    ignore: "Se non hai fatto tu questa richiesta, ignora questa email. Il tuo account resta invariato.",
    expires: "Il link scade tra {hours} ore.",
    signoff: "Il team di Egypt Nilevia",
  },
  de: {
    verifySubject: "Bestätigen Sie Ihre E-Mail-Adresse",
    verifyIntro:
      "Willkommen bei Egypt Nilevia. Bitte bestätigen Sie Ihre E-Mail-Adresse, um Ihr Konto zu aktivieren.",
    verifyAction: "E-Mail-Adresse bestätigen",
    resetSubject: "Passwort zurücksetzen",
    resetIntro: "Wir haben eine Anfrage erhalten, das Passwort Ihres Egypt-Nilevia-Kontos zurückzusetzen.",
    resetAction: "Neues Passwort festlegen",
    ignore:
      "Wenn Sie diese Anfrage nicht gestellt haben, können Sie diese E-Mail ignorieren. Ihr Konto bleibt unverändert.",
    expires: "Dieser Link ist {hours} Stunden gültig.",
    signoff: "Ihr Egypt-Nilevia-Team",
  },
  zh: {
    verifySubject: "请确认您的电子邮箱地址",
    verifyIntro: "欢迎来到 Egypt Nilevia。请确认您的电子邮箱地址以激活账户。",
    verifyAction: "确认邮箱地址",
    resetSubject: "重置密码",
    resetIntro: "我们收到了重置您 Egypt Nilevia 账户密码的请求。",
    resetAction: "设置新密码",
    ignore: "如果这不是您本人的操作，请忽略此邮件，您的账户不会有任何变化。",
    expires: "此链接将在 {hours} 小时后失效。",
    signoff: "Egypt Nilevia 团队",
  },
  es: {
    verifySubject: "Confirma tu dirección de correo electrónico",
    verifyIntro: "Bienvenido a Egypt Nilevia. Confirma tu correo electrónico para activar tu cuenta.",
    verifyAction: "Confirmar correo electrónico",
    resetSubject: "Restablece tu contraseña",
    resetIntro: "Hemos recibido una solicitud para restablecer la contraseña de tu cuenta de Egypt Nilevia.",
    resetAction: "Elegir una contraseña nueva",
    ignore: "Si no lo has solicitado tú, ignora este correo. Tu cuenta no cambiará.",
    expires: "Este enlace caduca en {hours} horas.",
    signoff: "El equipo de Egypt Nilevia",
  },
  fr: {
    verifySubject: "Confirmez votre adresse e-mail",
    verifyIntro: "Bienvenue chez Egypt Nilevia. Confirmez votre adresse e-mail pour activer votre compte.",
    verifyAction: "Confirmer l'adresse e-mail",
    resetSubject: "Réinitialisez votre mot de passe",
    resetIntro: "Nous avons reçu une demande de réinitialisation du mot de passe de votre compte Egypt Nilevia.",
    resetAction: "Choisir un nouveau mot de passe",
    ignore: "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail. Votre compte ne sera pas modifié.",
    expires: "Ce lien expire dans {hours} heures.",
    signoff: "L'équipe Egypt Nilevia",
  },
  pt: {
    verifySubject: "Confirme o seu endereço de e-mail",
    verifyIntro: "Bem-vindo à Egypt Nilevia. Confirme o seu e-mail para ativar a sua conta.",
    verifyAction: "Confirmar e-mail",
    resetSubject: "Redefina a sua palavra-passe",
    resetIntro: "Recebemos um pedido para redefinir a palavra-passe da sua conta Egypt Nilevia.",
    resetAction: "Escolher uma nova palavra-passe",
    ignore: "Se não foi você que fez este pedido, ignore este e-mail. A sua conta não será alterada.",
    expires: "Este link expira em {hours} horas.",
    signoff: "A equipa Egypt Nilevia",
  },
  tr: {
    verifySubject: "E-posta adresinizi doğrulayın",
    verifyIntro: "Egypt Nilevia'ya hoş geldiniz. Hesabınızı etkinleştirmek için e-posta adresinizi doğrulayın.",
    verifyAction: "E-postayı doğrula",
    resetSubject: "Şifrenizi sıfırlayın",
    resetIntro: "Egypt Nilevia hesabınızın şifresini sıfırlama talebi aldık.",
    resetAction: "Yeni bir şifre belirle",
    ignore: "Bu talebi siz yapmadıysanız bu e-postayı dikkate almayın. Hesabınızda bir değişiklik olmayacak.",
    expires: "Bu bağlantının süresi {hours} saat içinde dolar.",
    signoff: "Egypt Nilevia ekibi",
  },
};

export type RenderedEmail = { subject: string; html: string; text: string; locale: Locale };

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Table-based layout for email clients; navy and ivory only, logo as a hosted PNG (DESIGN_SYSTEM.md §2). */
export function layout(
  locale: Locale,
  paragraphs: string[],
  action: { label: string; url: string },
  footer: string[],
) {
  const dir = localeInfo[locale].dir;
  const logo = new URL("/brand/v2/logo-full-color.png", env().APP_URL).toString();
  const p = (t: string) =>
    `<p style="margin:0 0 16px;font:16px/1.6 Arial,Helvetica,sans-serif;color:#1c1f24">${escapeHtml(t)}</p>`;
  const small = (t: string) =>
    `<p style="margin:0 0 8px;font:13px/1.5 Arial,Helvetica,sans-serif;color:#5f6773">${escapeHtml(t)}</p>`;
  return `<!doctype html><html lang="${localeInfo[locale].hreflang}" dir="${dir}"><body style="margin:0;background:#faf7f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e6e8eb">
<tr><td align="center" style="padding:32px 32px 8px"><img src="${logo}" width="150" alt="Egypt Nilevia" style="display:block;border:0;height:auto"></td></tr>
<tr><td dir="${dir}" style="padding:24px 32px 8px;text-align:${dir === "rtl" ? "right" : "left"}">
${paragraphs.map(p).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#011f42;color:#faf7f2;text-decoration:none;font:600 15px Arial,Helvetica,sans-serif;padding:14px 24px;border-radius:2px">${escapeHtml(action.label)}</a></p>
${small(action.url)}
</td></tr>
<tr><td dir="${dir}" style="padding:16px 32px 32px;border-top:1px solid #e6e8eb;text-align:${dir === "rtl" ? "right" : "left"}">${footer.map(small).join("")}</td></tr>
</table></td></tr></table></body></html>`;
}

export function text(paragraphs: string[], url: string, footer: string[]) {
  return [...paragraphs, "", url, "", ...footer].join("\n");
}

export function asLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : "en";
}

export function renderVerifyEmail(localeValue: string | null | undefined, url: string): RenderedEmail {
  const locale = asLocale(localeValue);
  const c = accountCopy[locale];
  const footer = [c.expires.replace("{hours}", "24"), c.ignore, c.signoff];
  return {
    locale,
    subject: c.verifySubject,
    html: layout(locale, [c.verifyIntro], { label: c.verifyAction, url }, footer),
    text: text([c.verifyIntro], url, footer),
  };
}

export function renderResetPassword(localeValue: string | null | undefined, url: string): RenderedEmail {
  const locale = asLocale(localeValue);
  const c = accountCopy[locale];
  const footer = [c.expires.replace("{hours}", "1"), c.ignore, c.signoff];
  return {
    locale,
    subject: c.resetSubject,
    html: layout(locale, [c.resetIntro], { label: c.resetAction, url }, footer),
    text: text([c.resetIntro], url, footer),
  };
}

/** Staff emails are English: the dashboard is English until Phase 8. */
export function renderStaffInvitation(input: {
  inviterName: string | null;
  url: string;
  hours: number;
}): RenderedEmail {
  const intro = input.inviterName
    ? `${input.inviterName} has invited you to join the Egypt Nilevia team dashboard.`
    : "You have been invited to join the Egypt Nilevia team dashboard.";
  const body = [
    intro,
    "Set your name and password, then set up two-factor authentication with an authenticator app.",
  ];
  const footer = [
    `This invitation expires in ${input.hours} hours and can be used once.`,
    "If you were not expecting it, you can ignore this email.",
    "Egypt Nilevia",
  ];
  return {
    locale: "en",
    subject: "Your invitation to the Egypt Nilevia dashboard",
    html: layout("en", body, { label: "Accept invitation", url: input.url }, footer),
    text: text(body, input.url, footer),
  };
}

export function renderStaffReset(url: string): RenderedEmail {
  const body = ["We received a request to reset the password for your Egypt Nilevia staff account."];
  const footer = [
    "This link expires in 1 hour. Two-factor authentication is still required after the reset.",
    "If you did not request this, contact your administrator.",
    "Egypt Nilevia",
  ];
  return {
    locale: "en",
    subject: "Reset your Egypt Nilevia staff password",
    html: layout("en", body, { label: "Choose a new password", url }, footer),
    text: text(body, url, footer),
  };
}
