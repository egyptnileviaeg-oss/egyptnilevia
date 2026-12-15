"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { Check, ChevronDown, Globe } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Button, Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { LOCALE_COOKIE, localeInfo, locales, type Locale } from "@/i18n/config";
import { switchLocalePath } from "@/i18n/negotiate";
import { cn } from "@/lib/cn";
import { writePreferenceCookie } from "./preferences";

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
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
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
            navigate(switchLocalePath(pathname, target));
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
