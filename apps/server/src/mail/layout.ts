// Gestaltung der Mails als Funkspruch bzw. Lagemeldung: Papier, Marinetinte, Siegelrot. Nur Tabellen und
// Inline-Stile (robust in Outlook, Gmail, Apple Mail), keine externen Bilder, keine Zählpixel. Jede Mail hat eine
// Textfassung und unten den Abmelde-Link.

export const COLORS = { paper: "#f4efe4", card: "#fffaf0", ink: "#14243a", ink2: "#4a5568", rule: "#d9cfb8", siegel: "#a8321f", accent: "#1e3a5f", brass: "#a37f2c" };

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"];

/** Zeitgruppe wie im Marinefunk: TTHHMM + Zonenbuchstabe + MON + JJ, nach deutscher Zeit (A = MEZ, B = MESZ). */
export function zeitgruppe(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", year: "2-digit", month: "numeric", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset" }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const zone = g("timeZoneName").includes("+2") ? "B" : "A";
  return `${g("day")}${g("hour")}${g("minute")}${zone} ${MONTHS[Number(g("month")) - 1]} ${g("year")}`;
}

export interface MailBlock {
  kind: "FUNKSPRUCH" | "LAGEMELDUNG";
  preheader: string; // Vorschauzeile im Posteingang
  headline: string;
  meta: [string, string][]; // Kopf: Zeitgruppe, Schiff, Schauplatz …
  paragraphs: string[]; // reiner Text, wird escaped
  rows?: { title: string; items: [string, string][] }; // kleine Tabelle (Wochenrückblick)
  button?: { label: string; url: string };
  after?: string[]; // Text unter dem Knopf
  unsubscribeUrl: string;
  unsubscribeLabel: string;
  publicUrl: string;
}

export interface RenderedMail {
  subject: string;
  html: string;
  text: string;
}

const FONT_SERIF = "Georgia, 'Times New Roman', serif";
const FONT_MONO = "'Courier New', Courier, monospace";
const FONT_SANS = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export function renderHtml(b: MailBlock, subject: string): string {
  const c = COLORS;
  const meta = b.meta
    .map(([k, v]) => `<span style="display:inline-block;padding:2px 14px 2px 0;font-family:${FONT_MONO};font-size:12px;color:${c.ink2};">${esc(k)}&nbsp;<span style="color:${c.ink};font-weight:bold;">${esc(v)}</span></span>`)
    .join(" ");
  const paras = b.paragraphs.map((p) => `<p style="margin:0 0 14px 0;font-family:${FONT_SANS};font-size:16px;line-height:1.5;color:${c.ink};">${esc(p)}</p>`).join("");
  const rows = b.rows
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 18px 0;border-collapse:collapse;">
<tr><td colspan="2" style="padding:0 0 6px 0;font-family:${FONT_MONO};font-size:12px;letter-spacing:2px;color:${c.siegel};">${esc(b.rows.title)}</td></tr>
${b.rows.items.map(([k, v]) => `<tr><td style="padding:6px 8px 6px 0;border-top:1px solid ${c.rule};font-family:${FONT_SANS};font-size:15px;color:${c.ink};">${esc(k)}</td><td align="right" style="padding:6px 0;border-top:1px solid ${c.rule};font-family:${FONT_MONO};font-size:14px;color:${c.ink};white-space:nowrap;">${esc(v)}</td></tr>`).join("\n")}
</table>`
    : "";
  const button = b.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px 0;"><tr>
<td align="center" bgcolor="${c.accent}" style="border-radius:8px;">
<a href="${esc(b.button.url)}" target="_blank" style="display:inline-block;padding:16px 34px;font-family:${FONT_SANS};font-size:18px;font-weight:bold;color:${c.paper};text-decoration:none;border-radius:8px;border:2px solid ${c.accent};">${esc(b.button.label)}</a>
</td></tr></table>`
    : "";
  const after = (b.after ?? []).map((p) => `<p style="margin:0 0 10px 0;font-family:${FONT_SANS};font-size:13px;line-height:1.5;color:${c.ink2};">${esc(p)}</p>`).join("");
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${c.paper};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(b.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.paper}" style="background:${c.paper};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:${c.card};border:1px solid ${c.rule};border-top:6px solid ${c.siegel};">
<tr><td style="padding:22px 26px 6px 26px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font-family:${FONT_MONO};font-size:13px;letter-spacing:4px;color:${c.siegel};font-weight:bold;">${esc(b.kind)}</td>
<td align="right" style="font-family:${FONT_SERIF};font-size:16px;font-weight:bold;color:${c.ink};">Signatur</td>
</tr></table>
</td></tr>
<tr><td style="padding:4px 26px 12px 26px;border-bottom:1px dashed ${c.rule};">
${meta}
</td></tr>
<tr><td style="padding:20px 26px 6px 26px;">
<h1 style="margin:0 0 14px 0;font-family:${FONT_SERIF};font-size:26px;line-height:1.25;color:${c.ink};">${esc(b.headline)}</h1>
${paras}${rows}${button}${after}
</td></tr>
<tr><td style="padding:10px 26px 20px 26px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border:2px solid ${c.siegel};border-radius:50%;width:44px;height:44px;text-align:center;font-family:${FONT_SERIF};font-size:13px;font-weight:bold;color:${c.siegel};">SG</td>
<td style="padding-left:12px;font-family:${FONT_MONO};font-size:12px;color:${c.ink2};">ENDE DER MELDUNG</td>
</tr></table>
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:14px 26px;font-family:${FONT_SANS};font-size:12px;line-height:1.5;color:${c.ink2};">
Signatur · <a href="${esc(b.publicUrl)}" style="color:${c.ink2};">${esc(b.publicUrl.replace(/^https?:\/\//, ""))}</a><br>
<a href="${esc(b.unsubscribeUrl)}" style="color:${c.ink2};">${esc(b.unsubscribeLabel)}</a>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

export function renderText(b: MailBlock): string {
  const line = "=".repeat(44);
  const out = [b.kind, line, ...b.meta.map(([k, v]) => `${k}: ${v}`), line, "", b.headline.toUpperCase(), "", ...b.paragraphs.flatMap((p) => [p, ""])];
  if (b.rows) out.push(b.rows.title, ...b.rows.items.map(([k, v]) => `  ${k} … ${v}`), "");
  if (b.button) out.push(`${b.button.label}:`, b.button.url, "");
  for (const p of b.after ?? []) out.push(p, "");
  out.push("ENDE DER MELDUNG", "", "--", `Signatur · ${b.publicUrl}`, `${b.unsubscribeLabel}: ${b.unsubscribeUrl}`);
  return out.join("\n");
}

export function render(b: MailBlock, subject: string): RenderedMail {
  return { subject, html: renderHtml(b, subject), text: renderText(b) };
}
