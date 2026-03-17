/**
 * Hostname/IP validation to block SSRF to internal networks.
 *
 * Blocks: loopback, private RFC1918, link-local, metadata endpoints,
 * and common cloud metadata hostnames.
 */

import { isIP } from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.google",
  "169.254.169.254",  // AWS/GCP/Azure metadata
]);

/**
 * Returns true if a hostname resolves to a private/internal address
 * that should not be reachable via the proxy.
 */
export function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(lower)) return true;

  // Block numeric IPs in private ranges
  const ipVersion = isIP(lower);
  if (ipVersion === 4) return isPrivateIPv4(lower);
  if (ipVersion === 6) return isPrivateIPv6(lower);

  // Hostnames that end with .local or .internal
  if (lower.endsWith(".local") || lower.endsWith(".internal")) return true;

  return false;
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p))) return true; // malformed = blocked

  const [a, b] = parts;

  // 127.0.0.0/8 — loopback
  if (a === 127) return true;
  // 10.0.0.0/8 — private
  if (a === 10) return true;
  // 172.16.0.0/12 — private
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 — private
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 — link-local
  if (a === 169 && b === 254) return true;
  // 0.0.0.0/8
  if (a === 0) return true;

  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  // ::1 loopback
  if (lower === "::1" || lower === "0000:0000:0000:0000:0000:0000:0000:0001") return true;
  // :: unspecified
  if (lower === "::") return true;
  // fe80::/10 link-local
  if (lower.startsWith("fe80:") || lower.startsWith("fe80")) return true;
  // fc00::/7 unique-local
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  // ::ffff:127.0.0.1 and other IPv4-mapped addresses
  if (lower.startsWith("::ffff:")) {
    const v4 = lower.slice(7);
    if (isIP(v4) === 4) return isPrivateIPv4(v4);
  }
  return false;
}
