/**
 * The internal system lives under one prefix on the RIMOV domain:
 * rimov-technologies.vercel.app/app → this app (the public site keeps "/").
 * Next adds it to <Link>, router and redirect() automatically; use BASE_PATH
 * only for raw URLs (manifest, media, addresses shown to the user).
 */
export const BASE_PATH = '/app';
