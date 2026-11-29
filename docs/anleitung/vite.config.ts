// Anleitung als kleine React-Seite: Kapitel (TSX) setzen Zahlen aus den Regeln ein und nutzen die Zeichnungen des
// Spiels (Spielmarken, Seitenansichten). Gebaut nach ausgabe/html; skripte/pdf.mjs blättert sie in A4-Seiten und
// druckt das PDF. Aufruf über `npm run anleitung` (Wurzel).
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  base: "./",
  plugins: [react(), tailwindcss()],
  define: { __ANLEITUNG_DATUM__: JSON.stringify(process.env.ANLEITUNG_DATUM ?? new Date().toISOString()) },
  build: { outDir: "ausgabe/html", emptyOutDir: true, chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { port: 5195, fs: { allow: [fileURLToPath(new URL("../..", import.meta.url))] } },
  logLevel: "warn",
});
