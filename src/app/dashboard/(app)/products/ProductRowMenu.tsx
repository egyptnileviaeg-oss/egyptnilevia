"use client";

import { startNavProgress } from "@/components/ui/NavProgress";
import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/Feedback";
import { ConfirmDialog, Menu } from "@/components/ui/Overlay";
import { duplicateProductAction, productRowAction, type ProductRowOp } from "./actions";

type Can = { edit: boolean; create: boolean; publish: boolean; remove: boolean };

/** Row actions for one product. Only actions the user may perform are listed; the server checks again. */
export function ProductRowMenu({
  product,
  can,
}: {
  product: { id: string; title: string; status: string; isFeatured: boolean; liveHref: string | null };
  can: Can;
}) {
  const router = useRouter();
  const navigate = (...a: Parameters<typeof router.push>) => {
    startNavProgress();
    router.push(...a);
  };
  const { notify } = useToast();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const run = (op: ProductRowOp) =>
    start(async () => {
      const r = await productRowAction(op, product.id);
      if (r.status !== "idle") notify(r.message, r.status === "error" ? "error" : "success");
    });
  const items = [
    { id: "edit", label: "Edit" },
    ...(product.liveHref ? [{ id: "view", label: "View on website" }] : []),
    ...(can.create ? [{ id: "duplicate", label: "Duplicate as draft" }] : []),
    ...(can.publish && product.status !== "PUBLISHED" ? [{ id: "publish", label: "Publish" }] : []),
    ...(can.publish && product.status === "PUBLISHED" ? [{ id: "unpublish", label: "Unpublish" }] : []),
    ...(can.edit
      ? [
          {
            id: product.isFeatured ? "unfeature" : "feature",
            label: product.isFeatured ? "Remove from featured" : "Feature",
          },
        ]
      : []),
    ...(can.edit && product.isFeatured
      ? [
          { id: "up", label: "Move earlier in featured" },
          { id: "down", label: "Move later in featured" },
        ]
      : []),
    ...(can.remove ? [{ id: "archive", label: "Archive", danger: true }] : []),
  ];
  return (
    <>
      <Menu
        label={`Actions for ${product.title}`}
        trigger={<MoreHorizontal aria-hidden className={pending ? "size-4 animate-pulse" : "size-4"} />}
        items={items}
        onAction={(key) => {
          const k = String(key);
          if (k === "edit") navigate(`/dashboard/products/${product.id}`);
          else if (k === "view") window.open(product.liveHref!, "_blank", "noopener");
          else if (k === "duplicate")
            start(async () => {
              const r = await duplicateProductAction(product.id);
              if (r.status === "error") notify(r.message, "error");
            });
          else if (k === "archive") setConfirm(true);
          else run(k as ProductRowOp);
        }}
      />
      <ConfirmDialog
        isOpen={confirm}
        onOpenChange={setConfirm}
        title={`Archive ${product.title}?`}
        message="It disappears from the website and from this list. Existing bookings keep their details. Products with upcoming bookings cannot be archived."
        confirmLabel="Archive"
        cancelLabel="Cancel"
        closeLabel="Close"
        destructive
        onConfirm={async () => {
          const r = await productRowAction("archive", product.id);
          if (r.status !== "idle") notify(r.message, r.status === "error" ? "error" : "success");
          setConfirm(false);
        }}
      />
    </>
  );
}
