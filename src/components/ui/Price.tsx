import { formatMoney } from "@/i18n/format";
import { cn } from "@/lib/cn";

/** Displays a Decimal amount (passed as a string, never a float). The site charges in US dollars (D-028). */
export function Price({
  amount,
  currency,
  locale,
  className,
}: {
  amount: string;
  currency: string;
  locale: string;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      <bdi>{formatMoney(amount, currency, locale)}</bdi>
    </span>
  );
}
