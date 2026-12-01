"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; tone: ToastTone; message: string };

const ToastContext = createContext<{ notify: (message: string, tone?: ToastTone) => void } | null>(null);

/**
 * Minimal accessible toast system: polite live region for success/info, assertive for errors.
 * Toasts are dismissible and auto-hide after 6s (errors stay until dismissed).
 */
export function ToastProvider({ children, dismissLabel }: { children: ReactNode; dismissLabel: string }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);
  const notify = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = nextId.current++;
      setItems((all) => [...all.slice(-3), { id, tone, message }]);
      if (tone !== "error") setTimeout(() => dismiss(id), 6000);
    },
    [dismiss],
  );
  const value = useMemo(() => ({ notify }), [notify]);
  const icons = { success: CheckCircle2, error: XCircle, info: Info };
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed end-4 bottom-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        <div role="status" aria-live="polite" className="contents">
          {items
            .filter((t) => t.tone !== "error")
            .map((t) => (
              <ToastView
                key={t.id}
                item={t}
                Icon={icons[t.tone]}
                onDismiss={dismiss}
                dismissLabel={dismissLabel}
              />
            ))}
        </div>
        <div role="alert" aria-live="assertive" className="contents">
          {items
            .filter((t) => t.tone === "error")
            .map((t) => (
              <ToastView
                key={t.id}
                item={t}
                Icon={icons.error}
                onDismiss={dismiss}
                dismissLabel={dismissLabel}
              />
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({
  item,
  Icon,
  onDismiss,
  dismissLabel,
}: {
  item: ToastItem;
  Icon: typeof Info;
  onDismiss: (id: number) => void;
  dismissLabel: string;
}) {
  return (
    <div className="pointer-events-auto flex items-start gap-3 rounded-[6px] border border-grey-200 bg-white p-4 text-sm text-charcoal-900 shadow-lg">
      <Icon
        aria-hidden
        className={cn(
          "mt-0.5 size-4 shrink-0",
          item.tone === "success" && "text-success-600",
          item.tone === "error" && "text-danger-600",
          item.tone === "info" && "text-blue-500",
        )}
      />
      <p className="flex-1">{item.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={dismissLabel}
        className="rounded-full p-0.5 text-grey-500 hover:text-charcoal-900"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

/** Inline message for page or form level feedback. */
export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "success" | "warning" | "error";
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    info: ["bg-blue-100 border-blue-500/30 text-navy-900", Info],
    success: ["bg-success-50 border-success-600/30 text-success-600", CheckCircle2],
    warning: ["bg-warning-50 border-warning-600/30 text-warning-600", AlertTriangle],
    error: ["bg-danger-50 border-danger-600/30 text-danger-600", XCircle],
  } as const;
  const [cls, Icon] = styles[tone];
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn("flex gap-3 rounded-[6px] border p-4 text-sm", cls)}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-charcoal-900">{children}</div>
      </div>
    </div>
  );
}
