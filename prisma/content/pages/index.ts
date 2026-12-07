import type { Locale } from "../../../src/i18n/config";
import type { ExtraPages } from "../types";
import { ar } from "./ar";
import { de } from "./de";
import { en } from "./en";
import { es } from "./es";
import { it } from "./it";
import { ru } from "./ru";
import { zh } from "./zh";

export const EXTRA_PAGES: Record<Locale, ExtraPages> = { en, de, es, it, ru, zh, ar };
