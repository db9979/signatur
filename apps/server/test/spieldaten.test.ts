// Anonyme Spieldaten: Annahme ohne Konto, strenge Prüfung (kein Seed, keine Konto-ID, keine IP gespeichert),
// Ratenbegrenzung je IP, Admin-Statistik mit Simulationsvergleich und Markierung, Zeitraum, CSV, Rechte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, account, invite, start } from "./hilfe.ts";
import { RULES, berlinDate } from "../src/core.ts";
import { simTarget } from "../src/simziele.ts";
import { csvCell, period, spieldatenAufraeumen } from "../src/spieldaten.ts";

const today = berlinDate();
const rec = (o: Record<string, unknown> = {}) => ({
  day: today,
  appVersion: "0.6.0",
  rulesVersion: RULES.version,
  mode: "frei",
  ship: "korvette",
  difficulty: "normal",
  mission: "durchbruch",
  theater: "sund",
  status: "durchbruch",
  aborted: false,
  turns: 11,
  maxChain: 2,
  score: 640,
  ...o,
});

test("Spieldaten: Annahme ohne Konto, ohne Personenbezug", async () => {
  const s = await start();
  try {
    const c = s.client();
    let r = await c.post("/api/spieldaten", { records: [rec({ seed: "Nebel-123", userId: 7, orders: [1, 2], ip: "1.2.3.4" }), rec({ aborted: true, status: "laufend", turns: 4 }), rec({ mode: "unsinn" }), rec({ day: "2001-01-01" })] });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.accepted, 2);
    assert.equal(r.data.rejected, 2);
    const cols = (s.ctx.db.prepare("PRAGMA table_info(play_stats)").all() as { name: string }[]).map((x) => x.name);
    for (const bad of ["seed", "user_id", "ip", "orders", "created_at"]) assert.ok(!cols.includes(bad), `Spalte ${bad} darf es nicht geben`);
    const rows = s.ctx.db.prepare("SELECT * FROM play_stats ORDER BY id").all() as Record<string, unknown>[];
    assert.equal(rows.length, 2);
    assert.equal(rows[1]?.status, "abgebrochen");
    assert.equal(rows[1]?.success, 0);
    assert.ok(!JSON.stringify(rows).includes("Nebel-123"));
    assert.ok(!JSON.stringify(rows).includes("127.0.0.1"));
    // Leere oder zu große Pakete
    assert.equal((await c.post("/api/spieldaten", { records: [] })).status, 400);
    assert.equal((await c.post("/api/spieldaten", { records: Array.from({ length: 51 }, () => rec()) })).status, 400);
    // CSRF gilt auch hier
    assert.equal((await c.req("POST", "/api/spieldaten", { records: [rec()] }, { "X-Signatur": "0" })).status, 403);
  } finally {
    s.close();
  }
});

test("Spieldaten: Ratenbegrenzung je IP (nur im Speicher)", async () => {
  const s = await start();
  try {
    const c = s.client();
    let last = 200;
    for (let i = 0; i < 31; i++) last = (await c.post("/api/spieldaten", { records: [rec()] })).status;
    assert.equal(last, 429);
  } finally {
    s.close();
  }
});

test("Spieldaten: Admin-Statistik, Markierung, Zeitraum, CSV, Rechte", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const spieler = await account(s, "lotse@example.org", "Lotse", code);
    const c = s.client();
    // 30 Fahrten Korvette/Normal/Durchbruch/Sund: nur 3 Erfolge (10 %) – Simulation erwartet 65 % (Mittel) → auffällig
    const many = [...Array.from({ length: 3 }, () => rec()), ...Array.from({ length: 27 }, () => rec({ status: "versenkt" }))];
    await c.post("/api/spieldaten", { records: many.slice(0, 30) });
    // 5 Fahrten Fregatte, Schwer, Tagesfahrt, davon 2 abgebrochen (zu wenige für eine Markierung)
    await c.post("/api/spieldaten", { records: [rec({ ship: "fregatte", difficulty: "schwer", mode: "tages" }), rec({ ship: "fregatte", difficulty: "schwer", mode: "tages", status: "zeit" }), rec({ ship: "fregatte", difficulty: "schwer", mode: "tages", status: "versenkt" }), rec({ ship: "fregatte", difficulty: "schwer", mode: "tages", aborted: true }), rec({ ship: "fregatte", difficulty: "schwer", mode: "tages", aborted: true })] });
    // ältere Fahrt (Zeitraum-Filter)
    const old = new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10);
    await c.post("/api/spieldaten", { records: [rec({ day: old, mode: "feldzug" })] });

    // Rechte
    assert.equal((await c.get("/api/admin/statistik")).status, 401);
    assert.equal((await spieler.get("/api/admin/statistik")).status, 403);
    assert.equal((await spieler.get("/api/admin/statistik.csv")).status, 403);

    let r = await admin.get("/api/admin/statistik");
    assert.equal(r.status, 200);
    assert.equal(r.data.total.runs, 36);
    assert.equal(r.data.total.aborted, 2);
    const kor = r.data.dims.ship.find((g: { value: string }) => g.value === "korvette");
    assert.equal(kor.runs, 31);
    assert.equal(kor.flag, true, "Abweichung > 15 pp bei ≥ 20 Fahrten");
    const want = simTarget("korvette", "normal", "durchbruch", "sund", "mittel") as number;
    assert.ok(Math.abs(kor.simRate - want) < 1e-9);
    const freg = r.data.dims.ship.find((g: { value: string }) => g.value === "fregatte");
    assert.equal(freg.runs, 5);
    assert.equal(freg.abortRate, 0.4);
    assert.equal(freg.flag, false, "zu wenige Fahrten");
    const tages = r.data.dims.mode.find((g: { value: string }) => g.value === "tages");
    assert.equal(tages.finished, 3);
    assert.match(r.data.quelle, /REGELN/);
    assert.ok(r.data.felder.some((f: { value: string; flag: boolean }) => f.value === "korvette/normal/durchbruch/sund" && f.flag));

    // Zeitraum: nur heute → ohne die alte Feldzug-Fahrt
    r = await admin.get(`/api/admin/statistik?von=${today}&bis=${today}`);
    assert.equal(r.data.total.runs, 35);
    assert.ok(!r.data.dims.mode.some((g: { value: string }) => g.value === "feldzug"));
    // Vergleichswert „Kluger“
    r = await admin.get("/api/admin/statistik?ref=klug");
    assert.equal(r.data.ref, "klug");

    // CSV
    r = await admin.get("/api/admin/statistik.csv");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type") ?? "", /text\/csv/);
    assert.match(r.headers.get("content-disposition") ?? "", /attachment/);
    const lines = String(r.data).trim().split(/\r\n/);
    assert.equal(lines.length, 37);
    assert.match(lines[0] as string, /tag;version;regelversion;modus/);
    r = await admin.get("/api/admin/statistik.csv?art=gruppen");
    assert.match(String(r.data), /merkmal;wert;fahrten/);
    assert.match(String(r.data), /ship;korvette;31;/);
  } finally {
    s.close();
  }
});

test("Spieldaten: Tagesbudget, Aufbewahrung 180 Tage, Zeitraumgrenze, CSV ohne Formeln (M3)", async () => {
  const s = await start({ spieldatenBudget: 10 });
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const c = s.client();
    let r = await c.post("/api/spieldaten", { records: Array.from({ length: 8 }, () => rec()) });
    assert.equal(r.data.accepted, 8);
    r = await c.post("/api/spieldaten", { records: [...Array.from({ length: 4 }, () => rec()), rec({ appVersion: "+1+1" })] });
    assert.equal(r.data.accepted, 2, "Tagesbudget insgesamt (über alle Absender)");
    r = await c.post("/api/spieldaten", { records: [rec()] });
    assert.equal(r.data.accepted, 0);
    // Formel-Zelle in der CSV als Text gekennzeichnet
    s.ctx.db.prepare("UPDATE play_stats SET app_version = '+1+1' WHERE id = 1").run();
    const csvText = String((await admin.get("/api/admin/statistik.csv")).data);
    assert.ok(csvText.includes(";'+1+1;"), "Formel als Text");
    assert.ok(!/;\+1\+1;/.test(csvText));
    assert.equal(csvCell(-5), "-5", "Zahlen bleiben Zahlen");
    assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(csvCell("@a;b"), `"'@a;b"`);
    // Aufbewahrung: Datensätze älter als 180 Tage fallen weg
    const alt = new Date(Date.now() - 200 * 86400000).toISOString().slice(0, 10);
    s.ctx.db.prepare("UPDATE play_stats SET day = ? WHERE id <= 3").run(alt);
    assert.equal(spieldatenAufraeumen(s.ctx), 3);
    assert.equal(Number((s.ctx.db.prepare("SELECT COUNT(*) n FROM play_stats").get() as { n: number }).n), 7);
    // Zeitraum höchstens ein Jahr, Standard die letzten 90 Tage
    const p = period(new URLSearchParams("von=2000-01-01&bis=2026-06-30"), "2026-11-29");
    assert.equal(p.bis, "2026-06-30");
    assert.equal(p.von, "2025-06-30");
    assert.equal(period(new URLSearchParams(""), "2026-11-29").von, "2026-09-01");
    assert.equal(period(new URLSearchParams("bis=2099-01-01"), "2026-11-29").bis, "2026-11-29");
  } finally {
    s.close();
  }
});
