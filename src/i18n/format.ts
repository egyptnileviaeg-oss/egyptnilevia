/** Replaces `{name}` placeholders. Unknown placeholders are left visible so missing data is noticed. */
export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * Formats a decimal amount given as a string (never a float) for display.
 * Uses Intl with the exact string so no binary floating-point rounding is introduced.
 */
export function formatMoney(amount: string, currency: string, locale: string): string {
  if (!/^-?\d+(\.\d+)?$/.test(amount)) throw new Error(`Invalid decimal amount: ${amount}`);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    // Intl.NumberFormat accepts numeric strings ("string decimal") without converting to float.
  }).format(amount as unknown as number);
}
