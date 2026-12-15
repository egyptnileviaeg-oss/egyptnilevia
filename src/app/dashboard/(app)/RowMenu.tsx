"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/Feedback";
import { ConfirmDialog, Menu } from "@/components/ui/Overlay";
import type { ActionState } from "./action-state";

export type RowMenuItem = {
  id: string;
  label: string;
  /** Navigates instead of calling the action. */
  href?: string;
  danger?: boolean;
  confirm?: { title: string; message: string; label: string };
};

/**
 * Generic row actions menu. `action` is a server action (usually bound to the row id) that receives the
 * item id; it must check permissions itself. Only pass items the user may perform.
 */
export function RowMenu({
  label,
  items,
  action,
}: {
  label: string;
  items: RowMenuItem[];
  action: (op: string) => Promise<ActionState>;
}) {
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState<RowMenuItem | null>(null);
  const run = async (op: string) => {
    const r = await action(op);
    if (r.status !== "idle") notify(r.message, r.status === "error" ? "error" : "success");
    router.refresh();
  };
  if (items.length === 0) return null;
  return (
    <>
      <Menu
        label={label}
        trigger={<MoreHorizontal aria-hidden className={pending ? "size-4 animate-pulse" : "size-4"} />}
        items={items}
        onAction={(key) => {
          const item = items.find((i) => i.id === String(key));
          if (!item) return;
          if (item.href) navigate(item.href);
          else if (item.confirm) setAsking(item);
          else start(() => run(item.id));
        }}
      />
      <ConfirmDialog
        isOpen={!!asking}
        onOpenChange={(open) => !open && setAsking(null)}
        title={asking?.confirm?.title ?? ""}
        message={asking?.confirm?.message ?? ""}
        confirmLabel={asking?.confirm?.label ?? "Confirm"}
        cancelLabel="Cancel"
        closeLabel="Close"
        destructive={asking?.danger}
        onConfirm={async () => {
          if (asking) await run(asking.id);
          setAsking(null);
        }}
      />
    </>
  );
}
