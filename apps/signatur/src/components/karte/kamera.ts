// Kamera der Seekarte: Zoom und Verschieben (zwei Finger, Mausrad, Ziehen), Doppeltippen = Gesamtansicht, sanftes
// Heranzoomen auf einen Ausschnitt. Während einer Geste wird nur das viewBox-Attribut gesetzt (kein Neuzeichnen).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Cam {
  cx: number;
  cy: number;
  k: number; // Bildpunkte je SVG-Einheit
}

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useCamera(o: { mapW: number; mapH: number; enabled: boolean; maxZoom?: number }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const size = useRef({ W: 1, H: 1 });
  const cam = useRef<Cam>({ cx: o.mapW / 2, cy: o.mapH / 2, k: 1 });
  const anim = useRef<number | null>(null);
  const [kState, setK] = useState(1); // für Darstellung (Feldgröße), nach Gesten aktualisiert
  const [zoomed, setZoomed] = useState(false);
  const fitK = () => Math.min(size.current.W / o.mapW, size.current.H / o.mapH);

  const clamp = useCallback(
    (c: Cam): Cam => {
      const { W, H } = size.current;
      const k0 = Math.min(W / o.mapW, H / o.mapH);
      const k = o.enabled ? Math.max(k0, Math.min(k0 * (o.maxZoom ?? 4), c.k)) : k0;
      const lim = (v: number, view: number, total: number) => (total <= view ? total / 2 : Math.max(view / 2, Math.min(total - view / 2, v)));
      return { k, cx: lim(c.cx, W / k, o.mapW), cy: lim(c.cy, H / k, o.mapH) };
    },
    [o.mapW, o.mapH, o.enabled, o.maxZoom],
  );

  const apply = useCallback(
    (c: Cam, commit: boolean) => {
      const next = clamp(c);
      cam.current = next;
      const { W, H } = size.current;
      const svg = svgRef.current;
      if (svg) svg.setAttribute("viewBox", `${(next.cx - W / 2 / next.k).toFixed(2)} ${(next.cy - H / 2 / next.k).toFixed(2)} ${(W / next.k).toFixed(2)} ${(H / next.k).toFixed(2)}`);
      if (commit) {
        setK(next.k);
        setZoomed(next.k > fitK() * 1.02);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clamp],
  );

  const tweenTo = useCallback(
    (target: Cam) => {
      if (anim.current) cancelAnimationFrame(anim.current);
      const from = { ...cam.current };
      const to = clamp(target);
      if (reduced()) return apply(to, true);
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / 320);
        const e = 1 - (1 - t) ** 3;
        apply({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, k: from.k + (to.k - from.k) * e }, t >= 1);
        anim.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply, clamp],
  );

  /** Ausschnitt ins Bild holen; minK: kleinster Zoom (z. B. damit Felder groß genug zum Antippen sind). */
  const focus = useCallback(
    (r: Rect, minK = 0, maxK = Infinity, animate = true) => {
      if (!o.enabled) return;
      const { W, H } = size.current;
      const k = Math.min(maxK, Math.max(minK, Math.min(W / r.w, H / r.h)));
      const c = { cx: r.x + r.w / 2, cy: r.y + r.h / 2, k };
      if (animate) tweenTo(c);
      else apply(c, true);
    },
    [o.enabled, tweenTo, apply],
  );

  const reset = useCallback(() => tweenTo({ cx: o.mapW / 2, cy: o.mapH / 2, k: 0 }), [tweenTo, o.mapW, o.mapH]);

  /** Auf einen Punkt (SVG-Einheiten) mit Zoom k heranzoomen. */
  const zoomAt = useCallback((x: number, y: number, k: number) => tweenTo({ cx: x, cy: y, k }), [tweenTo]);

  // Größe messen; bei Änderung Ausschnitt halten
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const wasFit = cam.current.k <= fitK() * 1.02;
      size.current = { W: Math.max(1, r.width), H: Math.max(1, r.height) };
      apply(wasFit || !o.enabled ? { cx: o.mapW / 2, cy: o.mapH / 2, k: 0 } : cam.current, true);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apply, o.mapW, o.mapH, o.enabled]);

  // Gesten
  const dragged = useRef(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !o.enabled) return;
    const pts = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number } | null = null;
    let pinch: { d: number; k: number; mx: number; my: number; cx: number; cy: number } | null = null;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const toMap = (p: { x: number; y: number }, c: Cam) => ({ x: c.cx + (p.x - size.current.W / 2) / c.k, y: c.cy + (p.y - size.current.H / 2) / c.k });
    const down = (e: PointerEvent) => {
      if (anim.current) cancelAnimationFrame(anim.current);
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) {
        start = local(e);
        dragged.current = false;
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: cam.current.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.current.cx, cy: cam.current.cy };
        dragged.current = true;
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId) as { x: number; y: number };
      const p = local(e);
      pts.set(e.pointerId, p);
      if (pts.size === 1 && start) {
        if (!dragged.current && Math.hypot(p.x - start.x, p.y - start.y) > 8) {
          dragged.current = true;
          el.setPointerCapture?.(e.pointerId);
        }
        if (dragged.current) apply({ ...cam.current, cx: cam.current.cx - (p.x - prev.x) / cam.current.k, cy: cam.current.cy - (p.y - prev.y) / cam.current.k }, false);
      } else if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const k = pinch.k * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
        const anchor = toMap({ x: pinch.mx, y: pinch.my }, { cx: pinch.cx, cy: pinch.cy, k: pinch.k });
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        apply({ k, cx: anchor.x - (mx - size.current.W / 2) / k, cy: anchor.y - (my - size.current.H / 2) / k }, false);
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        start = null;
        apply(cam.current, true);
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      const c = cam.current;
      const anchor = toMap(p, c);
      const k = c.k * Math.exp(-e.deltaY * 0.0015);
      apply({ k, cx: anchor.x - (p.x - size.current.W / 2) / k, cy: anchor.y - (p.y - size.current.H / 2) / k }, true);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [o.enabled, apply]);

  /** Wurde gerade gezogen oder gezoomt? Dann ist der folgende Klick kein Antippen. */
  const wasDrag = () => dragged.current;

  return { wrapRef, svgRef, k: kState, zoomed, focus, reset, zoomAt, wasDrag, fitK };
}
