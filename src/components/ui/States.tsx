import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shown when a list or page has no data. Always explains why and, if possible, what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-14 text-center", className)}>
      {Icon && <Icon aria-hidden className="size-8 text-grey-500" strokeWidth={1.5} />}
      <h3 className="text-base font-semibold text-navy-900">{title}</h3>
      {description && <p className="max-w-md text-sm text-grey-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Error panel for failed loads. Never shows raw exception text; shows a support reference instead. */
export function ErrorState({
  title,
  description,
  reference,
  action,
}: {
  title: string;
  description?: ReactNode;
  reference?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[6px] border border-danger-600/20 bg-danger-50 px-6 py-10 text-center"
    >
      <h3 className="text-base font-semibold text-danger-600">{title}</h3>
      {description && <p className="max-w-md text-sm text-charcoal-900">{description}</p>}
      {reference && <p className="font-mono text-xs text-grey-500">Ref: {reference}</p>}
      {action}
    </div>
  );
}

/** Loading placeholder that reserves layout space (prevents CLS). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-[4px] bg-grey-200", className)} />;
}

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

/** Status indicator: colour is always paired with text, never the only signal. */
export function StatusPill({ tone = "neutral", children }: { tone?: StatusTone; children: ReactNode }) {
  const tones: Record<StatusTone, string> = {
    neutral: "bg-grey-100 text-grey-700 ring-grey-300",
    info: "bg-blue-100 text-navy-800 ring-blue-500/30",
    success: "bg-success-50 text-success-600 ring-success-600/30",
    warning: "bg-warning-50 text-warning-600 ring-warning-600/30",
    danger: "bg-danger-50 text-danger-600 ring-danger-600/30",
  };
  const dot: Record<StatusTone, string> = {
    neutral: "bg-grey-500",
    info: "bg-blue-500",
    success: "bg-success-600",
    warning: "bg-warning-600",
    danger: "bg-danger-600",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        tones[tone],
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dot[tone])} />
      {children}
    </span>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("eyebrow inline-block text-[0.65rem] text-navy-900", className)}>{children}</span>
  );
}
