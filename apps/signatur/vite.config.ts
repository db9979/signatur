import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };

// Liste aller gebauten Dateien für den Service Worker (Offline-Vorabablage).
function precacheList(): Plugin {
  return {
    name: "signatur-precache",
    apply: "build",
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => /\.(js|css|woff2?|svg|png)$/.test(f))
        .map((f) => `/${f}`)
        .sort();
      this.emitFile({ type: "asset", fileName: "precache.json", source: JSON.stringify({ version: pkg.version, files }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precacheList()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: "dist", emptyOutDir: true },
  // Entwicklung: Schnittstelle an den lokalen Server (npm run server:dev) weiterreichen
  server: { port: 5190, fs: { allow: ["../.."] }, proxy: { "/api": "http://localhost:8081" } },
  preview: { port: 5191, proxy: {} }, // Vorschau ohne Server: Spiel läuft abgemeldet
});
