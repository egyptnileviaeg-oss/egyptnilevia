"use client";

import { Printer } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";

/** Opens the browser's print dialog, which can also save the page as a PDF. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonClasses("secondary", "md", "print:hidden")}
    >
      <Printer aria-hidden className="size-4" />
      {label}
    </button>
  );
}
