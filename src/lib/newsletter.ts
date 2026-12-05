import { createServerFn } from "@tanstack/react-start";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/** Newsletter signup shared by every form. Runs on the server, so the Mailrelay key stays private. */
export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string }) => input)
  .handler(async ({ data }) => {
    const { subscribeToMailrelay } = await import("./newsletter.server");
    return subscribeToMailrelay(data.email);
  });
