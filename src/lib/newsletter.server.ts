export interface SubscribeResult {
  ok: boolean;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Adds the address to Mailrelay (POST /api/v1/subscribers). Server only: the API key never leaves here. */
export async function subscribeToMailrelay(rawEmail: string): Promise<SubscribeResult> {
  const email = String(rawEmail ?? "").trim();
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return { ok: false, message: "Ingresa un correo válido." };
  }

  const subdomain = process.env["MAILRELAY_SUBDOMAIN"];
  const apiKey = process.env["MAILRELAY_API_KEY"];
  if (!subdomain?.trim() || !apiKey?.trim()) {
    console.error("[newsletter] MAILRELAY_SUBDOMAIN / MAILRELAY_API_KEY are not configured");
    return { ok: false, message: "No pudimos suscribirte. Inténtalo de nuevo." };
  }
  const host = subdomain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  const groupId = process.env["MAILRELAY_GROUP_ID"]?.trim();
  const groupNumber = groupId ? Number(groupId) : NaN;

  try {
    const res = await fetch(`https://${host}/api/v1/subscribers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Auth-Token": apiKey.trim() },
      body: JSON.stringify({
        status: "active",
        email,
        group_ids: Number.isFinite(groupNumber) ? [groupNumber] : undefined,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) return { ok: true, message: "¡Gracias por suscribirte!" };

    const body = await res.text().catch(() => "");
    if (res.status === 422 && /already (been taken|exists)/i.test(body)) {
      return { ok: true, message: "Este correo ya está suscrito a la lista." };
    }
    console.error(`[newsletter] Mailrelay responded ${res.status}: ${body.slice(0, 300)}`);
    return {
      ok: false,
      message:
        res.status === 422
          ? "Ese correo no es válido."
          : "No pudimos suscribirte. Inténtalo de nuevo.",
    };
  } catch (err) {
    console.error("[newsletter] Mailrelay request failed", err);
    return { ok: false, message: "No pudimos suscribirte. Inténtalo de nuevo." };
  }
}
