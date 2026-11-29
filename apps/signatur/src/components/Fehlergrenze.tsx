// React-Fehlergrenze (0.8.1): fängt Fehler beim Zeichnen ab, meldet sie ohne Personenbezug (fehlerbericht.ts) und zeigt
// statt einer leeren Seite einen Hinweis mit „Neu laden“. Spielstände liegen im Browser und bleiben erhalten.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { melden } from "../fehlerbericht.ts";

export class Fehlergrenze extends Component<{ children: ReactNode }, { kaputt: boolean }> {
  state = { kaputt: false };

  static getDerivedStateFromError(): { kaputt: boolean } {
    return { kaputt: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const e = new Error(error.message);
    e.name = error.name;
    e.stack = `${error.stack ?? ""}\n${(info.componentStack ?? "").split("\n").slice(0, 4).join("\n")}`;
    melden("react", e);
  }

  render(): ReactNode {
    if (!this.state.kaputt) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-md rounded-xl border border-rule bg-card p-5 text-ink" data-testid="fehlergrenze">
        <h1 className="font-serif text-2xl font-bold">Da ist etwas schiefgelaufen</h1>
        <p className="mt-2 text-sm text-ink2">Die Anzeige ist an einem Fehler gescheitert. Deine Fahrt und deine Ergebnisse sind gespeichert. Ein Bericht ohne persönliche Daten ging an die Werft.</p>
        <button type="button" className="mt-4 min-h-11 rounded-lg border border-accent px-4 font-semibold text-accent" onClick={() => location.reload()}>
          Neu laden
        </button>
      </div>
    );
  }
}
