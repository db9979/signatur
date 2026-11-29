import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./styles.css";
import { App } from "./App.tsx";
import { Fehlergrenze } from "./components/Fehlergrenze.tsx";
import { fehlerberichteEinrichten } from "./fehlerbericht.ts";

// Unbehandelte Fehler ohne Personenbezug an den Server melden (nur im gebauten Spiel)
if (import.meta.env.PROD) fehlerberichteEinrichten();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <Fehlergrenze>
      <App />
    </Fehlergrenze>
  </StrictMode>,
);

// Offline: Service Worker nur im gebauten Spiel; nach jedem Start alle Programmteile vorab ablegen lassen.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => (reg.active ?? reg.installing ?? reg.waiting)?.postMessage({ type: "precache" }))
      .catch(() => undefined);
  });
}
