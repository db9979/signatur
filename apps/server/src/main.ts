// Start des Servers: Einstellungen aus der Umgebung, Hintergrundläufe, sauberes Beenden bei SIGTERM (docker stop).
import { loadConfig } from "./config.ts";
import { createApp } from "./app.ts";
import { startJobs } from "./jobs.ts";

const cfg = loadConfig();
const { server, ctx, close } = createApp(cfg);
const stopJobs = cfg.jobs ? startJobs(ctx) : () => undefined;
server.listen(cfg.port, cfg.host, () => {
  ctx.log(`Signatur ${cfg.version} läuft auf ${cfg.host}:${cfg.port} · ${cfg.publicUrl} · Mail: ${cfg.mailMode}${ctx.mailer.blocked() ? ` (${ctx.mailer.blocked()})` : ""}`);
  if (!cfg.appSecret) ctx.log("Hinweis: APP_SECRET fehlt – es werden keine Mails verschickt.");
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
