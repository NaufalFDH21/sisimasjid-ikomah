import { createHmac, randomBytes } from "node:crypto";

function getPepper(): string {
  return (
    process.env.PSEUDONYM_PEPPER ||
    "sisimasjid-iqomah-hmac-pepper-anti-tajassus-2026"
  );
}

/**
 * Generates an irreversible keyed pseudonym ID for a user in public/semi-public
 * tables (such as KajianRegistration), preventing direct foreign key linkage
 * to the User table while allowing deterministic self-lookup and erasure.
 */
export function computeUserPseudonymId(userId: string): string {
  const digest = createHmac("sha256", getPepper())
    .update(`kajian-rsvp:${userId}`)
    .digest("hex");
  return `ps_${digest.slice(0, 32)}`;
}

/**
 * Generates an anonymized donor display tag such as "Muzakki-#842A"
 * to preserve donor privacy and sincerity (anti-riya & anti-tajassus).
 */
export function generateDonorPseudonym(hint?: string): string {
  if (hint && hint.trim().length > 0) {
    const clean = hint.trim();
    if (/^Muzakki-#[A-F0-9]{4}$/i.test(clean)) {
      return clean;
    }
    const digest = createHmac("sha256", getPepper())
      .update(`donor:${clean.toLowerCase()}`)
      .digest("hex")
      .slice(0, 4)
      .toUpperCase();
    return `Muzakki-#${digest}`;
  }
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `Muzakki-#${suffix}`;
}
