const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/**
 * Single entry point for newsletter signups.
 * TODO: /newsletter never had a backend (it only flipped local state). Persist the address here
 * (Supabase table or email provider) once chosen, and every signup form picks it up.
 */
export async function subscribeToNewsletter(email: string): Promise<void> {
  if (!isValidEmail(email)) throw new Error("invalid-email");
}
