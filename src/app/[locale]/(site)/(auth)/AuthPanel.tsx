import type { ReactNode } from "react";

/** Quiet, centred frame for account forms: serif title, short intro, form, secondary links. */
export function AuthPanel({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="bg-ivory-50 py-16 md:py-24">
      <div className="container-page">
        <div className="mx-auto w-full max-w-md border border-grey-200 bg-white px-6 py-10 sm:px-10">
          <h1 className="text-display-md text-navy-900">{title}</h1>
          {intro && <p className="mt-3 text-grey-700">{intro}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-grey-200 pt-6 text-sm text-grey-700">{footer}</div>}
        </div>
      </div>
    </section>
  );
}
