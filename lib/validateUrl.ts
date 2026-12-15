import dns from "node:dns/promises";
import net from "node:net";

export class UrlError extends Error {}

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

function isPrivateIPv6(ip: string): boolean {
  const l = ip.toLowerCase();
  if (l === "::1" || l === "::") return true;
  if (l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80")) return true;
  if (l.startsWith("::ffff:")) {
    const v4 = l.slice(7);
    return net.isIPv4(v4) ? isPrivateIPv4(v4) : true;
  }
  return false;
}

function isPrivateIp(ip: string): boolean {
  return net.isIPv4(ip) ? isPrivateIPv4(ip) : isPrivateIPv6(ip);
}

export async function validateUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlError("Invalid URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlError("Only http and https URLs are allowed.");
  }

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) {
    throw new UrlError("This host is not allowed.");
  }

  // Literal IP or DNS-resolved addresses: all must be public.
  const addresses = net.isIP(host)
    ? [host]
    : (await dns.lookup(host, { all: true }).catch(() => {
        throw new UrlError("Could not resolve this host.");
      })).map((r) => r.address);

  if (addresses.some(isPrivateIp)) {
    throw new UrlError("This host is not allowed.");
  }

  return url;
}