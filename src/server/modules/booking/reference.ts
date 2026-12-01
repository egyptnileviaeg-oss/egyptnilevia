import { randomInt } from "node:crypto";

/** Crockford base32 without I, L, O, U: easy to read aloud and to type from an email. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A booking reference such as "NLV-7K3Q-92HD" (about 40 bits of randomness; uniqueness is checked on insert). */
export function newBookingReference(): string {
  return newReference("NLV");
}

/** The same shape with another prefix, e.g. "SUP-7K3Q-92HD" for support requests. */
export function newReference(prefix: string): string {
  const block = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${prefix}-${block()}-${block()}`;
}

export const REFERENCE_PATTERN = /^NLV-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;
