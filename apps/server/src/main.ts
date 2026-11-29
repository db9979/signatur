// Start des Servers: Einstellungen aus der Umgebung, Hintergrundläufe, sauberes Beenden bei SIGTERM (docker stop).
import { lchownSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "./config.ts";
import { createApp } from "./app.ts";
import { startJobs } from "./jobs.ts";

// Neue Dateien (Datenbank, Sicherungen, Schlüssel) nur für den Dienstbenutzer lesbar
process.umask(0o077);
const cfg = loadConfig();

/** Im Container als root gestartet: Datenordner dem Benutzer node (uid/gid 1000, wie der Pi-Benutzer) geben, auch wenn
 *  Docker ./data als root angelegt hat, und danach die Rechte abgeben. */
function dropPrivileges(dir: string): void {
  if (typeof process.getuid !== "function" || process.getuid() !== 0) return;
  const uid = Number(process.env.RUN_UID ?? 1000);
  const gid = Number(process.env.RUN_GID ?? 1000);
  mkdirSync(dir, { recursive: true });
  const walk = (p: string) => {
    const st = lstatSync(p);
    // lchown: symbolische Links selbst übernehmen, nie ihr Ziel (außerhalb des Datenordners)
    if (st.uid !== uid || st.gid !== gid) lchownSync(p, uid, gid);
    if (st.isDirectory() && !st.isSymbolicLink()) for (const f of readdirSync(p)) walk(join(p, f));
  };
  walk(dir);
  // Zusatzgruppen von root ablegen, dann Gruppe, dann Benutzer
  process.setgroups?.([]);
  process.setgid?.(gid);
  process.setuid?.(uid);
}
dropPrivileges(cfg.dataDir);
const { server, ctx, close } = createApp(cfg);
const stopJobs = cfg.jobs ? startJobs(ctx) : () => undefined;
server.listen(cfg.port, cfg.host, () => {
  ctx.log(`Signatur ${cfg.version} läuft auf ${cfg.host}:${cfg.port} · ${cfg.publicUrl} · Mail: ${cfg.mailMode}${ctx.mailer.blocked() ? ` (${ctx.mailer.blocked()})` : ""}`);
  for (const w of cfg.warnings) ctx.log(`Warnung: ${w}`);
  if (!cfg.appSecret && !cfg.warnings.some((w) => w.startsWith("APP_SECRET"))) ctx.log("Hinweis: APP_SECRET fehlt – es werden keine Mails verschickt.");
  if (cfg.trustProxy.mode === "liste") ctx.log(`Reverse-Proxy: X-Forwarded-For nur von ${cfg.trustProxy.text.join(", ")}`);
  if (!cfg.adminEmail) ctx.log("Hinweis: ADMIN_EMAIL fehlt – niemand bekommt Adminrechte.");
});
for (const sig of ["SIGTERM", "SIGINT"] as const)
  process.on(sig, () => {
    ctx.log(`${sig}: beende.`);
    stopJobs();
    void ctx.mailer.idle().finally(() => {
      close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  });
