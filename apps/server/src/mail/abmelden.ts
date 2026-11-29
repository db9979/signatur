// Seite zum Abmelden aus Mails: erst fragen (GET), dann bestätigen (POST über den Knopf). Ohne Skript, eigene Herkunft.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type AbmeldeStand = "frage" | "erledigt" | "ungueltig";

export function unsubPage(stand: AbmeldeStand, what: string | null, url: string, query: string): string {
  const titel = stand === "frage" ? "Abmelden?" : stand === "erledigt" ? "Abgemeldet" : "Ungültiger Link";
  const text =
    stand === "frage"
      ? `Keine ${esc(what ?? "")} mehr bekommen? Du kannst das jederzeit in den Konto-Einstellungen wieder einschalten.`
      : stand === "erledigt"
        ? `Abgemeldet: ${esc(what ?? "")}. Du kannst das jederzeit in den Konto-Einstellungen wieder einschalten.`
        : "Dieser Abmelde-Link ist ungültig.";
  const knopf =
    stand === "frage"
      ? `<form method="post" action="/api/abmelden?${esc(query)}"><button type="submit" style="font:inherit;padding:10px 18px;background:#a8321f;color:#fffaf0;border:0;border-radius:4px;cursor:pointer">Ja, abmelden</button></form>`
      : "";
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Signatur · Abmelden</title></head>
<body style="margin:0;background:#f4efe4;color:#14243a;font-family:Georgia,serif"><div style="max-width:480px;margin:48px auto;padding:24px;background:#fffaf0;border:1px solid #d9cfb8;border-top:6px solid #a8321f">
<div style="font-family:'Courier New',monospace;letter-spacing:4px;color:#a8321f;font-weight:bold">FUNKSPRUCH</div><h1 style="font-size:24px">${titel}</h1>
<p style="font-family:Helvetica,Arial,sans-serif;line-height:1.5">${text}</p>${knopf}<p><a href="${esc(url)}" style="color:#1e3a5f">Zu Signatur</a></p></div></body></html>`;
}
