import { notFound } from "next/navigation";

/** Unknown paths under a locale render the localized, branded 404 (with site header and footer). */
export default function Missing() {
  notFound();
}
