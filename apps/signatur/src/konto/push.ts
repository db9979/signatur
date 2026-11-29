// Web-Push im Browser: Abo über den Service Worker (nur im gebauten Spiel), Schlüssel vom Server.
import { get, post } from "./api.ts";

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Push auf diesem Gerät einschalten; liefert die Zahl der Geräte. */
export async function enablePush(): Promise<number> {
  if (!pushSupported()) throw new Error("Dieser Browser kann keine Push-Benachrichtigungen (auf dem iPhone erst nach „Zum Home-Bildschirm“).");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Benachrichtigungen sind für diese Seite nicht erlaubt.");
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await get<{ publicKey: string }>("/api/push/schluessel");
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  const r = await post<{ devices: number }>("/api/push/abo", sub.toJSON());
  return r.devices;
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await post("/api/push/abo-loeschen", { endpoint: sub.endpoint }).catch(() => undefined);
  await sub.unsubscribe();
}

/** Abmelden: das Push-Abo dieses Geräts gleich mit entfernen (am Server und im Browser). */
export async function abmelden(): Promise<void> {
  const sub = await currentSubscription().catch(() => null);
  await post("/api/konto/abmelden", sub ? { endpoint: sub.endpoint } : {}).catch(() => undefined);
  if (sub) await sub.unsubscribe().catch(() => false);
}
