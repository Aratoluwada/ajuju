/** The public address, used for link previews. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://ajuju.pxxlspace.cv";

/** Shown on the privacy policy and terms. Both pages stay hidden until it's filled in. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
/** Who runs Ajuju, as named in the privacy policy and terms. */
export const OPERATOR = process.env.NEXT_PUBLIC_OPERATOR || "the Ajuju team in Nigeria";
export const POLICIES_READY = CONTACT_EMAIL !== "";
/** Change this whenever the wording of either page changes. */
export const POLICIES_UPDATED = "28 December 2026";
