// Spielstand-Abgleich: zwei Geräte desselben Kontos, Revisionen und Konflikte, Größenlimits, Rechte, Abmelden,
// Konto löschen löscht die abgeglichenen Daten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, PW, account, invite, start } from "./hilfe.ts";
import { SYNC_LIMITS } from "../src/abgleich.ts";

const A = "geraet-aaaaaaaa";
const B = "geraet-bbbbbbbb";

test("Abgleich: zwei Geräte, Revision, Konflikt", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const a = await account(s, "lotse@example.org", "Lotse", code);
    // zweites Gerät: gleiche Anmeldung, eigene Sitzung
    const b = s.client();
    assert.equal((await b.post("/api/konto/anmelden", { email: "lotse@example.org", password: PW })).status, 200);

    // Ohne Anmeldung kein Zugriff
    assert.equal((await s.client().get("/api/abgleich")).status, 401);
    assert.equal((await s.client().post("/api/abgleich", { device: A, items: [{ key: "fahrt", value: 1, baseRev: 0 }] })).status, 401);

    // Gerät A legt die laufende Fahrt an
    let r = await a.post("/api/abgleich", { device: A, deviceName: "Firefox auf Linux", items: [{ key: "fahrt", value: { zug: 3 }, baseRev: 0, changedAt: Date.now() - 1000 }] });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.deepEqual(r.data.results[0], { key: "fahrt", ok: true, rev: 1 });

    // Gerät B sieht sie
    r = await b.get("/api/abgleich");
    assert.equal(r.data.items.length, 1);
    assert.equal(r.data.items[0].rev, 1);
    assert.equal(r.data.items[0].deviceName, "Firefox auf Linux");
    assert.deepEqual(r.data.items[0].value, { zug: 3 });

    // B spielt weiter (Basis 1) → Revision 2
    r = await b.post("/api/abgleich", { device: B, deviceName: "Safari auf iPhone", items: [{ key: "fahrt", value: { zug: 5 }, baseRev: 1 }] });
    assert.equal(r.data.results[0].rev, 2);

    // A hat offline auch weitergespielt (Basis noch 1) → Konflikt mit dem Stand von B
    r = await a.post("/api/abgleich", { device: A, items: [{ key: "fahrt", value: { zug: 4 }, baseRev: 1 }] });
    assert.equal(r.status, 200);
    const res = r.data.results[0];
    assert.equal(res.ok, false);
    assert.equal(res.conflict.rev, 2);
    assert.equal(res.conflict.deviceName, "Safari auf iPhone");
    assert.deepEqual(res.conflict.value, { zug: 5 });

    // A übernimmt bewusst den eigenen Stand (Basis 2) → Revision 3; Tombstone (null) geht auch
    r = await a.post("/api/abgleich", { device: A, items: [{ key: "fahrt", value: null, baseRev: 2 }, { key: "ergebnisse", value: [{ id: "x" }], baseRev: 0 }] });
    assert.deepEqual(r.data.results.map((x: { rev: number }) => x.rev), [3, 1]);
    r = await b.get("/api/abgleich?keys=fahrt");
    assert.equal(r.data.items.length, 1);
    assert.equal(r.data.items[0].value, null);
    r = await b.get("/api/abgleich?meta=1");
    assert.equal(r.data.items[0].value, undefined);
    assert.ok(r.data.items[0].size > 0);

    // Änderungszeit in der Zukunft wird auf „jetzt“ gekappt
    r = await a.post("/api/abgleich", { device: A, items: [{ key: "einstellungen", value: {}, baseRev: 0, changedAt: Date.now() + 10 * 86400000 }] });
    r = await a.get("/api/abgleich?keys=einstellungen");
    assert.ok(r.data.items[0].changedAt <= Date.now() + 1000);

    // Fremdes Konto sieht nichts davon
    const c = await account(s, "fremd@example.org", "Fremder", code);
    r = await c.get("/api/abgleich");
    assert.equal(r.data.items.length, 0);

    // Abmelden: Daten bleiben am Konto, Zugriff erst wieder nach dem Anmelden
    await b.post("/api/konto/abmelden");
    assert.equal((await b.get("/api/abgleich")).status, 401);
    assert.equal((await a.get("/api/abgleich")).data.items.length, 3);
  } finally {
    s.close();
  }
});

test("Abgleich: Eingaben, Größenlimits, CSRF", async () => {
  const s = await start();
  try {
    const a = await account(s, ADMIN, "Admiral");
    const bad = async (body: unknown) => (await a.post("/api/abgleich", body)).status;
    assert.equal(await bad({ items: [{ key: "fahrt", value: 1, baseRev: 0 }] }), 400, "Gerät fehlt");
    assert.equal(await bad({ device: "kurz", items: [{ key: "fahrt", value: 1, baseRev: 0 }] }), 400);
    assert.equal(await bad({ device: A, items: [{ key: "Fahrt!", value: 1, baseRev: 0 }] }), 400, "Schlüssel");
    assert.equal(await bad({ device: A, items: [{ key: "fahrt", baseRev: 0 }] }), 400, "Wert fehlt");
    assert.equal(await bad({ device: A, items: [{ key: "fahrt", value: 1, baseRev: -1 }] }), 400);
    assert.equal(await bad({ device: A, items: [{ key: "a", value: 1, baseRev: 0 }, { key: "a", value: 2, baseRev: 0 }] }), 400, "doppelt");
    assert.equal(await bad({ device: A, items: Array.from({ length: 21 }, (_, i) => ({ key: `k${i}`, value: 1, baseRev: 0 })) }), 400);
    // Wert zu groß (über 512 KB, aber unter der Anfragegrenze)
    let r = await a.post("/api/abgleich", { device: A, items: [{ key: "gross", value: "x".repeat(SYNC_LIMITS.maxValue + 10), baseRev: 0 }] });
    assert.equal(r.status, 200);
    assert.equal(r.data.results[0].ok, false);
    assert.match(r.data.results[0].error, /zu groß/);
    // Anfrage zu groß
    r = await a.post("/api/abgleich", { device: A, items: [{ key: "riesig", value: "x".repeat(SYNC_LIMITS.maxRequest + 10), baseRev: 0 }] });
    assert.equal(r.status, 413);
    // Gesamtspeicher des Kontos
    const big = "y".repeat(SYNC_LIMITS.maxValue - 100);
    let full = false;
    for (let i = 0; i < 8 && !full; i++) {
      r = await a.post("/api/abgleich", { device: A, items: [{ key: `teil${i}`, value: big, baseRev: 0 }] });
      if (!r.data.results[0].ok) {
        full = true;
        assert.match(r.data.results[0].error, /voll/);
      }
    }
    assert.ok(full, "Gesamtgrenze greift");
    // Zahl der Schlüssel
    await a.req("DELETE", "/api/abgleich");
    for (let i = 0; i < SYNC_LIMITS.maxKeys; i += 20) {
      r = await a.post("/api/abgleich", { device: A, items: Array.from({ length: 20 }, (_, j) => ({ key: `k${i + j}`, value: 1, baseRev: 0 })) });
      assert.ok(r.data.results.every((x: { ok: boolean }) => x.ok));
    }
    r = await a.post("/api/abgleich", { device: A, items: [{ key: "einerzuviel", value: 1, baseRev: 0 }] });
    assert.match(r.data.results[0].error, /Zu viele/);
    // CSRF: ohne eigene Kopfzeile oder von fremdem Ursprung abgewiesen
    r = await a.req("POST", "/api/abgleich", { device: A, items: [{ key: "k0", value: 2, baseRev: 1 }] }, { "X-Signatur": "0" });
    assert.equal(r.status, 403);
    r = await a.req("POST", "/api/abgleich", { device: A, items: [{ key: "k0", value: 2, baseRev: 1 }] }, { Origin: "https://boese.example" });
    assert.equal(r.status, 403);
  } finally {
    s.close();
  }
});

test("Abgleich: Konto löschen löscht die Daten", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const a = await account(s, "lotse@example.org", "Lotse", code);
    await a.post("/api/abgleich", { device: A, items: [{ key: "feldzug", value: { etappe: 2 }, baseRev: 0 }] });
    const n = () => Number((s.ctx.db.prepare("SELECT COUNT(*) n FROM sync_items").get() as { n: number }).n);
    assert.equal(n(), 1);
    assert.equal((await a.post("/api/konto/loeschen", { password: PW })).status, 200);
    assert.equal(n(), 0);
    // Admin löscht einen Spieler: ebenso
    const b = await account(s, "zweiter@example.org", "Zweiter", code);
    await b.post("/api/abgleich", { device: B, items: [{ key: "ergebnisse", value: [], baseRev: 0 }] });
    const id = (await b.get("/api/konto")).data.user.id;
    assert.equal((await admin.req("DELETE", `/api/admin/spieler/${id}`)).status, 200);
    assert.equal(n(), 0);
  } finally {
    s.close();
  }
});
