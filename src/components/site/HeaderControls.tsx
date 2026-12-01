"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Header as AriaHeader,
  MenuSection,
} from "react-aria-components";
import {
  CURRENCY_COOKIE,
  LOCALE_COOKIE,
  defaultCurrency,
  displayCurrencies,
  isDisplayCurrency,
  localeInfo,
  locales,
  type DisplayCurrency,
  type Locale,
} from "@/i18n/config";
import { switchLocalePath } from "@/i18n/negotiate";
import { cn } from "@/lib/cn";
import { readCookie, writePreferenceCookie } from "./preferences";

const triggerClass =
  "inline-flex h-10 items-center gap-1.5 rounded-[4px] px-2.5 text-sm outline-none transition-colors data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500";
const popoverClass = "min-w-48 rounded-[6px] border border-grey-200 bg-white p-1 text-charcoal-900 shadow-lg";
const itemClass =
  "flex cursor-default items-center justify-between gap-6 rounded-[4px] px-3 py-2 text-sm outline-none data-[focused]:bg-blue-100";

export function LanguageMenu({
  locale,
  label,
  tone,
}: {
  locale: Locale;
  label: string;
  tone: "light" | "dark";
}) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <MenuTrigger>
      <Button
        className={cn(
          triggerClass,
          tone === "dark"
            ? "text-ivory-50 data-[hovered]:bg-white/10"
            : "text-navy-900 data-[hovered]:bg-grey-100",
        )}
      >
        <Globe aria-hidden className="size-4" />
        <span className="sr-only">{label}: </span>
        <span className="uppercase">{locale}</span>
        <span className="sr-only"> ({localeInfo[locale].nativeName})</span>
        <ChevronDown aria-hidden className="size-3.5 opacity-70" />
      </Button>
      <Popover placement="bottom end" className={popoverClass}>
        <Menu
          aria-label={label}
          selectionMode="single"
          selectedKeys={[locale]}
          onAction={(key) => {
            const target = key as Locale;
            writePreferenceCookie(LOCALE_COOKIE, target);
            router.push(switchLocalePath(pathname, target));
          }}
          className="outline-none"
        >
          {locales.map((l) => (
            <MenuItem
              key={l}
              id={l}
              textValue={localeInfo[l].nativeName}
              className={itemClass}
              lang={localeInfo[l].hreflang}
            >
              {({ isSelected }) => (
                <>
                  <span>{localeInfo[l].nativeName}</span>
                  {isSelected && <Check aria-hidden className="size-4 text-navy-900" />}
                </>
              )}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * Display-currency preference. Stored in a cookie; catalogue prices are converted for display only
 * and labelled as estimates (charges use the product's base currency).
 */
export function CurrencyMenu({ label, note, tone }: { label: string; note: string; tone: "light" | "dark" }) {
  const [currency, setCurrency] = useState<DisplayCurrency>(defaultCurrency);
  useEffect(() => {
    const saved = readCookie(CURRENCY_COOKIE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from cookie after hydration
    if (isDisplayCurrency(saved)) setCurrency(saved);
  }, []);
  return (
    <MenuTrigger>
      <Button
        className={cn(
          triggerClass,
          tone === "dark"
            ? "text-ivory-50 data-[hovered]:bg-white/10"
            : "text-navy-900 data-[hovered]:bg-grey-100",
        )}
      >
        <span className="sr-only">{label}: </span>
        <span className="tabular-nums">{currency}</span>
        <ChevronDown aria-hidden className="size-3.5 opacity-70" />
      </Button>
      <Popover placement="bottom end" className={popoverClass}>
        <Menu
          aria-label={label}
          selectionMode="single"
          selectedKeys={[currency]}
          onAction={(key) => {
            const next = String(key);
            if (!isDisplayCurrency(next)) return;
            writePreferenceCookie(CURRENCY_COOKIE, next);
            setCurrency(next);
            window.dispatchEvent(new CustomEvent("nlv:currency", { detail: next }));
          }}
          className="outline-none"
        >
          <MenuSection>
            <AriaHeader className="px-3 pt-2 pb-1 text-xs text-grey-500">{note}</AriaHeader>
            {displayCurrencies.map((c) => (
              <MenuItem key={c} id={c} className={itemClass}>
                {({ isSelected }) => (
                  <>
                    <span className="tabular-nums">{c}</span>
                    {isSelected && <Check aria-hidden className="size-4 text-navy-900" />}
                  </>
                )}
              </MenuItem>
            ))}
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
