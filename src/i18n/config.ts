export const locales = ["es", "en"] as const;
export type Locale = (typeof locales)[number];
export const isLocale = (value: string): value is Locale => locales.includes(value as Locale);
export const routeKeys = ["", "about", "artists", "news", "auditions", "projects", "contact"] as const;
export type RouteKey = (typeof routeKeys)[number];
