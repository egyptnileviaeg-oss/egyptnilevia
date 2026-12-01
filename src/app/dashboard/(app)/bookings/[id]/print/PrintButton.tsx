"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-[4px] bg-navy-900 px-4 py-2 text-sm font-medium text-white print:hidden"
    >
      Print
    </button>
  );
}
