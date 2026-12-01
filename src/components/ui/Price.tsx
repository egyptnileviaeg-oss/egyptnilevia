import { formatMoney } from "@/i18n/format";
import { cn } from "@/lib/cn";

/**
 * Displays a Decimal amount (passed as a string, never a float).
 * `isEstimate` marks converted display currencies, which must never look like a charge amount.
 */
export function Price({
  amount,
  currency,
  locale,
  isEstimate,
  estimateLabel,
  className,
}: {
  amount: string;
  currency: string;
  locale: string;
  isEstimate?: boolean;
  estimateLabel?: string;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      <bdi>
        {isEstimate ? "≈ " : ""}
        {formatMoney(amount, currency, locale)}
      </bdi>
      {isEstimate && estimateLabel && <span className="sr-only"> ({estimateLabel})</span>}
    </span>
  );
}
