import Link from "next/link";
import { localeInfo, locales, type Locale } from "@/i18n/config";

/** Language switcher for editors with one form per language (`?lang=`). */
export function LanguageTabs({
  base,
  current,
  status,
}: {
  base: string;
  current: Locale;
  status: Partial<Record<Locale, string>>;
}) {
  return (
    <nav aria-label="Language" className="flex flex-wrap gap-2">
      {locales.map((l) => (
        <Link
          key={l}
          href={`${base}${l === "en" ? "" : `?lang=${l}`}`}
          aria-current={current === l ? "page" : undefined}
          className="rounded-full border border-grey-200 px-3 py-1 text-sm aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white"
        >
          {localeInfo[l].englishName}
          <span className="ms-1.5 opacity-70">
            {status[l] ? (status[l] === "PUBLISHED" ? "· live" : "· draft") : "· empty"}
          </span>
        </Link>
      ))}
    </nav>
  );
}
