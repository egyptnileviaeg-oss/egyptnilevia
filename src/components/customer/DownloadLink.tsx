"use client";

import { buttonClasses } from "@/components/ui/Button";

/** A plain link to a file download, styled as a secondary button (not a client-side page navigation). */
export function DownloadLink({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <a href={href} download className={buttonClasses("secondary", "md", className)}>
      {label}
    </a>
  );
}
