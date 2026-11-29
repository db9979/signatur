// Absenderadresse einer Anfrage: X-Forwarded-For wird nur ausgewertet, wenn die Verbindung von einem eingetragenen
// Proxy kommt (TRUST_PROXY: eine oder mehrere IP-Adressen oder Netze, durch Komma getrennt). Für die Ratenbegrenzung
// werden IPv6-Adressen auf ihr /64-Netz zusammengefasst.
import type { IncomingMessage } from "node:http";
import { BlockList, isIP } from "node:net";

export interface TrustProxy {
  mode: "aus" | "alle" | "liste"; // alle: Altwert TRUST_PROXY=1 (jede Gegenstelle gilt als Proxy)
  list: BlockList;
  text: string[]; // eingetragene Einträge, für Protokoll und Admin-Anzeige
  invalid: string[];
}

/** Gegenstelle ohne IPv4-in-IPv6-Vorsatz („::ffff:1.2.3.4“ → „1.2.3.4“). */
export function plainIp(ip: string): string {
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  return m ? (m[1] as string) : ip;
}

export function parseTrustProxy(v: string | undefined): TrustProxy {
  const list = new BlockList();
  const raw = (v ?? "").trim();
  if (!raw || raw === "0" || raw === "false") return { mode: "aus", list, text: [], invalid: [] };
  if (raw === "1" || raw === "true") return { mode: "alle", list, text: [], invalid: [] };
  const text: string[] = [];
  const invalid: string[] = [];
  for (const part of raw.split(/[,\s]+/).filter(Boolean)) {
    const [addr0, bits] = part.split("/");
    const addr = plainIp(addr0 ?? "");
    const fam = isIP(addr);
    const n = bits === undefined ? (fam === 6 ? 128 : 32) : Number(bits);
    if (!fam || !Number.isInteger(n) || n < 0 || n > (fam === 6 ? 128 : 32)) {
      invalid.push(part);
      continue;
    }
    list.addSubnet(addr, n, fam === 6 ? "ipv6" : "ipv4");
    text.push(bits === undefined ? addr : `${addr}/${n}`);
  }
  return { mode: text.length ? "liste" : "aus", list, text, invalid };
}

export function isTrusted(t: TrustProxy, ip: string): boolean {
  if (t.mode === "alle") return true;
  if (t.mode === "aus") return false;
  const a = plainIp(ip);
  const fam = isIP(a);
  return !!fam && t.list.check(a, fam === 6 ? "ipv6" : "ipv4");
}

/** Absender: von rechts die erste Adresse in X-Forwarded-For, die nicht selbst ein eingetragener Proxy ist. Kommt die
 *  Verbindung nicht von einem Proxy, zählt nur die Gegenstelle. `ignored` meldet eine nicht vertrauenswürdige Gegenstelle,
 *  die trotzdem X-Forwarded-For schickt (Hinweis fürs Protokoll, etwa wenn Docker die Adresse des Proxys ersetzt). */
export function clientIp(raw: IncomingMessage, t: TrustProxy, ignored?: (remote: string) => void): string {
  const remote = plainIp(raw.socket.remoteAddress ?? "?");
  const xff = raw.headers["x-forwarded-for"];
  if (!xff) return remote;
  if (!isTrusted(t, remote)) {
    ignored?.(remote);
    return remote;
  }
  const list = (Array.isArray(xff) ? xff.join(",") : xff)
    .split(",")
    .map((s) => plainIp(s.trim()))
    .filter(Boolean);
  for (let i = list.length - 1; i >= 0; i--) {
    const ip = list[i] as string;
    if (!isIP(ip)) return remote; // Unsinn im Kopf: lieber die Gegenstelle
    if (t.mode === "alle" || !isTrusted(t, ip)) return ip;
  }
  return remote;
}

/** Schlüssel für die Ratenbegrenzung: IPv4 unverändert, IPv6 als /64-Netz (ein Anschluss bekommt meist ein ganzes /64). */
export function rateKey(ip: string): string {
  const a = plainIp(ip);
  if (isIP(a) !== 6) return a;
  const [head = "", tail = ""] = a.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const tl = tail ? tail.split(":") : [];
  const full = a.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - tl.length)).fill("0"), ...tl] : h;
  return `${full
    .slice(0, 4)
    .map((x) => x.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}
