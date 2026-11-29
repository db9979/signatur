// Anmeldestand für die ganze App. Ohne Server (offline, Entwicklung ohne Server) bleibt man einfach abgemeldet.
import { useCallback, useEffect, useState } from "react";
import { get, type KontoState } from "./api.ts";

export interface Konto extends KontoState {
  loaded: boolean;
  offline: boolean;
  refresh: () => Promise<void>;
  set: (k: KontoState) => void;
}

export function useKonto(): Konto {
  const [state, setState] = useState<KontoState & { loaded: boolean; offline: boolean }>({ user: null, loaded: false, offline: false });
  const refresh = useCallback(async () => {
    try {
      const k = await get<KontoState>("/api/konto");
      setState({ ...k, loaded: true, offline: false });
    } catch {
      setState({ user: null, loaded: true, offline: true });
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const set = useCallback((k: KontoState) => setState({ ...k, loaded: true, offline: false }), []);
  return { ...state, refresh, set };
}
