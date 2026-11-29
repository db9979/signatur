// Admin-Bereich (nur für Admins sichtbar; der Server prüft die Rechte bei jedem Aufruf selbst).
import { useState } from "react";
import { AdminBetrieb, AdminFahrten, AdminMail } from "../components/admin/Betrieb.tsx";
import { AdminCodes, AdminSpieler } from "../components/admin/Spieler.tsx";
import { AdminStatistik } from "../components/admin/Statistik.tsx";
import { Button, Segmented } from "../components/ui.tsx";

type Tab = "spieler" | "codes" | "mail" | "fahrten" | "statistik" | "betrieb";

export function AdminScreen(props: { onBack: () => void; onView: (runId: number) => void }) {
  const [tab, setTab] = useState<Tab>("spieler");
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3" data-testid="admin">
      <div className="flex items-center gap-2 px-1 pt-2">
        <h1 className="font-serif text-2xl font-semibold">Admin-Bereich</h1>
        <Button kind="ghost" className="ml-auto" onClick={props.onBack}>
          Konto
        </Button>
      </div>
      <Segmented<Tab>
        label="Bereich"
        value={tab}
        onChange={setTab}
        compact
        testId="admin-tabs"
        options={[
          { value: "spieler", label: "Spieler" },
          { value: "codes", label: "Codes" },
          { value: "mail", label: "E-Mail" },
          { value: "fahrten", label: "Fahrten" },
          { value: "statistik", label: "Statistik" },
          { value: "betrieb", label: "Betrieb" },
        ]}
      />
      {tab === "spieler" && <AdminSpieler />}
      {tab === "codes" && <AdminCodes />}
      {tab === "mail" && <AdminMail />}
      {tab === "fahrten" && <AdminFahrten onView={props.onView} />}
      {tab === "statistik" && <AdminStatistik />}
      {tab === "betrieb" && <AdminBetrieb />}
    </div>
  );
}
