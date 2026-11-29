// Kopf einer Seite: Rückweg „◀ Elternseite“ oben links, darunter die Überschrift als einziges h1 der Seite
// (Ziel für Fokus und Seitentitel beim Bildschirmwechsel); rechts daneben Platz für eine kleine Ergänzung.
import type { ReactNode } from "react";
import { BackLink } from "../ui.tsx";

export function SeitenKopf(props: { title: ReactNode; back?: { label: string; onClick: () => void; testId?: string }; kicker?: ReactNode; extra?: ReactNode; testId?: string; className?: string }) {
  return (
    <div className={`grid min-w-0 gap-0.5 px-1 ${props.className ?? ""}`}>
      {props.back && <BackLink label={props.back.label} onClick={props.back.onClick} testId={props.back.testId} />}
      {props.kicker && <div className="font-mono text-xs uppercase tracking-widest text-siegel">{props.kicker}</div>}
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="min-w-0 font-serif text-2xl font-semibold" data-testid={props.testId} tabIndex={-1}>
          {props.title}
        </h1>
        {props.extra}
      </div>
    </div>
  );
}
