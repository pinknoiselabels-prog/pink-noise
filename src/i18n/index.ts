import es from "./es";
import en from "./en";
import type { Locale } from "./config";
export const dictionaries = { es, en } as const;
export const getDictionary = (locale: Locale) => dictionaries[locale];
