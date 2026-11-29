// Abstimmhilfe Stufe 3: Verläufe einer Spielweise. Aufruf: node sim/diag3.ts Kluger uboot sund durchbruch normal 100 [zeigen]
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "../src/index.ts";
import { loadoutFor, play, strategiesFor } from "./simulate3.ts";

const [name = "Kluger", cls = "uboot", th = "sund", mi = "durchbruch", diff = "normal", n = "100", show] = process.argv.slice(2);
const end: Record<string, number> = {};
const by: Record<string, number> = {};
for (let i = 0; i < Number(n); i++) {
  const s = play(`sim-${i}`, diff as Difficulty, cls as ShipClass, mi as MissionKey, th as TheaterKey, strategiesFor(cls as ShipClass)[name]!, loadoutFor(cls as ShipClass, name, mi as MissionKey));
  end[`${s.status}`] = (end[s.status] ?? 0) + 1;
  for (const t of s.log) for (const a of t.attacks) if (a.by !== "spieler") by[`${a.by.replace(/-\d+b?$/, "")}:${a.kind}:${a.hits}`] = (by[`${a.by.replace(/-\d+b?$/, "")}:${a.kind}:${a.hits}`] ?? 0) + 1;
  for (const t of s.log) for (const c of t.contacts) if (c.hit) by[`kontakt ${c.threatId.replace(/-\d+b?$/, "")} ${c.channel ?? c.sig}`] = (by[`kontakt ${c.threatId.replace(/-\d+b?$/, "")} ${c.channel ?? c.sig}`] ?? 0) + 1;
  if (show && i < Number(show)) {
    console.log(`--- ${s.seed} ${s.status} Züge ${s.log.length}/${s.turns} Schicht ${s.layer}`);
    for (const t of s.log) console.log(`${t.turn}: ${t.from.c},${t.from.r}→${t.to.c},${t.to.r} ${t.depth ?? ""} B${t.battery ?? ""} ${t.orders.speed} K${JSON.stringify(t.chains)} ${t.contacts.filter((c) => c.hit).map((c) => c.threatId + ":" + (c.channel ?? c.sig)).join(" ")} ${t.attacks.map((a) => a.by + ":" + a.kind + ":" + a.hits).join(" ")}`);
  }
}
console.log(end);
console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25));
