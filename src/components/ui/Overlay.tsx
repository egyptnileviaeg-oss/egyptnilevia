"use client";

import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  Dialog,
  Heading,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuTrigger,
  Modal as AriaModal,
  ModalOverlay,
  Popover,
  Tooltip as AriaTooltip,
  TooltipTrigger,
  Button as AriaButton,
  type Key,
} from "react-aria-components";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { TextField } from "./Field";

type OverlayBase = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Accessible label for the close button (pass the translated "Close"). */
  closeLabel: string;
  isDismissable?: boolean;
};

function CloseButton({ label }: { label: string }) {
  return (
    <AriaButton
      slot="close"
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full text-grey-700 outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-grey-100"
    >
      <X aria-hidden className="size-5" />
    </AriaButton>
  );
}

const overlayClass = "fixed inset-0 z-50 bg-navy-950/50 backdrop-blur-[1px]";

/** Centered modal dialog with focus trap, Escape to close and scroll locking. */
export function Modal({
  isOpen,
  onOpenChange,
  title,
  children,
  footer,
  closeLabel,
  isDismissable = true,
}: OverlayBase) {
  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={isDismissable}
      className={cn(overlayClass, "flex items-center justify-center p-4")}
    >
      <AriaModal className="w-full max-w-lg rounded-[8px] bg-white shadow-2xl outline-none">
        <Dialog className="flex max-h-[85dvh] flex-col outline-none">
          <div className="flex items-center justify-between gap-4 border-b border-grey-200 px-6 py-4">
            <Heading slot="title" className="text-lg font-semibold text-navy-900">
              {title}
            </Heading>
            <CloseButton label={closeLabel} />
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <div className="flex justify-end gap-3 border-t border-grey-200 px-6 py-4">{footer}</div>
          )}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

/** Side panel that opens from the inline-end edge (mirrors in RTL). Used for edit forms and mobile navigation. */
export function Drawer({
  isOpen,
  onOpenChange,
  title,
  children,
  footer,
  closeLabel,
  side = "end",
  hideTitle,
}: OverlayBase & { side?: "start" | "end"; hideTitle?: boolean }) {
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable className={overlayClass}>
      <AriaModal
        className={cn(
          "fixed inset-y-0 flex w-full max-w-md flex-col bg-white shadow-2xl outline-none",
          side === "end" ? "end-0" : "start-0",
        )}
      >
        <Dialog className="flex h-full flex-col outline-none">
          <div className="flex items-center justify-between gap-4 border-b border-grey-200 px-6 py-4">
            <Heading
              slot="title"
              className={cn("text-lg font-semibold text-navy-900", hideTitle && "sr-only")}
            >
              {title}
            </Heading>
            <CloseButton label={closeLabel} />
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <div className="flex justify-end gap-3 border-t border-grey-200 px-6 py-4">{footer}</div>
          )}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

type ConfirmDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  /** For irreversible actions: the user must type this exact text before confirming. */
  typedConfirmation?: { label: string; value: string };
};

/** Confirmation for consequential actions. Destructive variant can require typed confirmation. */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  message,
  confirmLabel,
  cancelLabel,
  closeLabel,
  onConfirm,
  destructive,
  typedConfirmation,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const blocked = !!typedConfirmation && typed !== typedConfirmation.value;
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setTyped("");
        onOpenChange(open);
      }}
      title={title}
      closeLabel={closeLabel}
      isDismissable={!pending}
      footer={
        <>
          <Button variant="ghost" onPress={() => onOpenChange(false)} isDisabled={pending}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            isDisabled={blocked}
            isPending={pending}
            onPress={async () => {
              setPending(true);
              try {
                await onConfirm();
                onOpenChange(false);
                setTyped("");
              } finally {
                setPending(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-[0.95rem] text-grey-700">
        <div>{message}</div>
        {typedConfirmation && (
          <TextField label={typedConfirmation.label} value={typed} onChange={setTyped} autoComplete="off" />
        )}
      </div>
    </Modal>
  );
}

/** Dropdown menu (keyboard navigable, typeahead). */
export function Menu({
  trigger,
  items,
  onAction,
  label,
}: {
  trigger: ReactNode;
  label: string;
  items: { id: string; label: string; danger?: boolean }[];
  onAction: (key: Key) => void;
}) {
  return (
    <MenuTrigger>
      <AriaButton
        aria-label={label}
        className="inline-flex items-center gap-1 rounded-[var(--radius-control)] px-2 py-1.5 outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-grey-100"
      >
        {trigger}
      </AriaButton>
      <Popover className="min-w-44 rounded-[var(--radius-control)] border border-grey-200 bg-white p-1 shadow-lg">
        <AriaMenu items={items} onAction={onAction} className="outline-none">
          {(item) => (
            <AriaMenuItem
              id={item.id}
              className={cn(
                "cursor-default rounded-[4px] px-3 py-2 text-sm outline-none data-[focused]:bg-blue-100",
                item.danger ? "text-danger-600" : "text-charcoal-900",
              )}
            >
              {item.label}
            </AriaMenuItem>
          )}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}

/** Tooltip for supplementary text on focusable controls (never the only source of essential info). */
export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  return (
    <TooltipTrigger delay={400}>
      {children}
      <AriaTooltip
        offset={6}
        className="max-w-64 rounded-[4px] bg-navy-950 px-2.5 py-1.5 text-xs text-ivory-50 shadow-md"
      >
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
