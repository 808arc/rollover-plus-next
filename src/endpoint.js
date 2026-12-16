// Where an LLM request may go (SEC-03): https://, or http:// to this computer only, so the key and task text are never sent in the clear.
// The address is parsed with the WHATWG URL class, the same parser browsers use: it turns 2130706433, 0x7f.0.0.1, 0177.0.0.1 and 127.1
// into 127.0.0.1, so they count as this computer, while 127.0.0.1.nip.io and localhost.evil.com are other hosts. The normalized
// address (href) is the one sent, so what was checked is what is used. Only the parsed hostname is matched below, never the typed text.

// 127.0.0.0/8, ::1 (also as ::ffff:127.x.x.x) and localhost: the names that never leave this computer.
const loopback = (hostname) => hostname === "localhost" || hostname === "localhost." || hostname === "[::1]"
  || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) || /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(hostname);

// {ok, host, href} for an address that may be used, {ok: false, host, reason} otherwise. host is what the person is shown.
export function checkEndpoint(address) {
  let url;
  try { url = new URL(String(address ?? "").trim()); } catch { return { ok: false, host: "", reason: "it is not a full web address (https://…)" }; }
  const host = url.host;
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, host, reason: `${url.protocol} addresses are not allowed; use https://` };
  // http://127.0.0.1@evil.com goes to evil.com; https://evil.com@127.0.0.1 goes to 127.0.0.1. Either way the text misleads: refused.
  if (url.username || url.password) return { ok: false, host, reason: "it has a user name before @" };
  if (url.protocol === "http:" && !loopback(url.hostname)) return { ok: false, host, reason: "http:// is unencrypted; use https:// (http:// is allowed for this computer only)" };
  return { ok: true, host, href: url.href };
}

// Thrown before anything is sent to an address that checkEndpoint refuses. The message names the host, never the key.
export class RefusedAddress extends Error {
  constructor({ host, reason }) {
    super(`not sent to ${host || "this address"}: ${reason}`);
    this.host = host;
  }
}
