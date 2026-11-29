// Bedienhinweise („Ziel antippen …“, „Zwei Finger zoomen …“) nur in den ersten zwei Fahrten; danach per „?“.
// Gemerkt im Browser: die Kennungen der ersten Fahrten (höchstens drei).
import { useEffect, useState } from "react";

const KEY = "signatur.hinweise.v1";
const FIRST = 2;

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Gehört diese Fahrt zu den ersten zwei? Merkt sie sich beim ersten Aufruf. */
export function firstTrips(id: string): boolean {
  const list = load();
  if (list.includes(id)) return list.indexOf(id) < FIRST;
  if (list.length >= FIRST) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify([...list, id].slice(0, FIRST + 1)));
  } catch {
    /* Speicher gesperrt: Hinweise nur in dieser Sitzung */
  }
  return true;
}

/** [Hinweise sichtbar, umschalten]: in den ersten zwei Fahrten an, sonst aus; „?“ schaltet um. */
export function useHints(tripId: string): [boolean, () => void] {
  const [on, setOn] = useState(() => firstTrips(tripId));
  useEffect(() => setOn(firstTrips(tripId)), [tripId]);
  // Umschalten auch aus dem Menü (Hilfe → Bedienhinweise)
  useEffect(() => {
    const t = () => setOn((v) => !v);
    window.addEventListener(TOGGLE, t);
    return () => window.removeEventListener(TOGGLE, t);
  }, []);
  useEffect(() => {
    current = on;
  }, [on]);
  return [on, () => setOn((v) => !v)];
}

const TOGGLE = "sg-hinweise";
let current = false;

/** Bedienhinweise der laufenden Fahrt umschalten (Menü). */
export function toggleHints(): void {
  window.dispatchEvent(new Event(TOGGLE));
}

/** Sind die Bedienhinweise gerade an? */
export function hintsOn(): boolean {
  return current;
}
