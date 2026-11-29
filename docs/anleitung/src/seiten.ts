// Seitenumbruch im Browser: Die fertig gesetzten Kapitel (React) werden Block für Block in A4-Seiten gegossen.
// So kennt die Anleitung ihre Seitenzahlen selbst (Inhaltsverzeichnis, Kopf und Fuß), und das PDF ist die genaue
// Druckfassung dieser Seiten. Listen und Tabellen dürfen umbrechen, Überschriften bleiben beim folgenden Block,
// Kästen und Bilder bleiben ganz.

export interface Umbruch {
  seiten: number;
  warnungen: string[];
  ziele: Record<string, number>;
}

interface Kopf {
  links: string;
  rechts: string;
  fuss: string;
}

const HEADINGS = new Set(["H1", "H2", "H3", "H4"]);

function isHeading(el: Element): boolean {
  return HEADINGS.has(el.tagName) || el.classList.contains("vorspann") || el.classList.contains("halte");
}

function splittable(el: Element): boolean {
  if (el.classList.contains("ganz")) return false;
  return el.tagName === "UL" || el.tagName === "OL" || el.tagName === "TABLE" || el.classList.contains("teilbar");
}

export function paginate(fluss: HTMLElement, ziel: HTMLElement, kopf: Kopf): Umbruch {
  const warnungen: string[] = [];
  let nr = 0;
  let inhalt: HTMLElement | null = null;
  let titel = "";

  const fits = () => !!inhalt && inhalt.scrollHeight <= inhalt.clientHeight + 1;

  function newPage(cls = ""): HTMLElement {
    nr++;
    const s = document.createElement("div");
    s.className = `seite ${cls}`.trim();
    s.dataset.seite = String(nr);
    s.innerHTML = `<div class="kopf"><span><b></b></span><span class="kt"></span></div><div class="inhalt satz"></div><div class="fuss"><span class="ft"></span><span class="nr"></span></div>`;
    (s.querySelector(".kopf b") as HTMLElement).textContent = kopf.links;
    (s.querySelector(".kt") as HTMLElement).textContent = titel;
    (s.querySelector(".ft") as HTMLElement).textContent = kopf.fuss;
    (s.querySelector(".nr") as HTMLElement).textContent = String(nr);
    ziel.appendChild(s);
    inhalt = s.querySelector(".inhalt") as HTMLElement;
    return s;
  }

  /** Abschluss-Überschriften der Seite, die zum nächsten Block gehören. */
  function trailingHeadings(): Element[] {
    const out: Element[] = [];
    if (!inhalt) return out;
    let el = inhalt.lastElementChild;
    // Ein kurzer Absatz direkt nach einer Überschrift (Einleitung zum folgenden Bild oder zur Tabelle) zieht mit um
    if (el && el.tagName === "P" && el.previousElementSibling && isHeading(el.previousElementSibling) && el.getBoundingClientRect().height < 80) {
      out.unshift(el);
      el = el.previousElementSibling;
    }
    for (; el && isHeading(el); el = el.previousElementSibling) out.unshift(el);
    if (out.length === inhalt.children.length) return []; // Seite nur aus Überschriften: nicht umziehen
    return out;
  }

  function container(el: Element): Element {
    return el.tagName === "TABLE" ? (el.querySelector("tbody") as Element) : el;
  }

  function trySplit(block: HTMLElement): boolean {
    const src = container(block);
    const items = [...src.children];
    if (items.length < 2) return false;
    let shell: HTMLElement;
    if (block.tagName === "TABLE") {
      shell = block.cloneNode(false) as HTMLElement;
      const head = block.querySelector("thead");
      if (head) shell.appendChild(head.cloneNode(true));
      shell.appendChild(document.createElement("tbody"));
    } else shell = block.cloneNode(false) as HTMLElement;
    shell.removeAttribute("id");
    inhalt!.appendChild(shell);
    const dst = container(shell);
    let moved = 0;
    for (const it of items) {
      dst.appendChild(it);
      if (!fits()) {
        src.insertBefore(it, src.firstChild);
        break;
      }
      moved++;
    }
    if (moved === 0 || (moved === 1 && items.length > 2 && block.tagName !== "TABLE")) {
      // nichts (oder nur ein einzelner Punkt) passt: ganz auf die nächste Seite
      for (const it of [...dst.children].reverse()) src.insertBefore(it, src.firstChild);
      shell.remove();
      return false;
    }
    if (block.tagName === "OL") (block as HTMLOListElement).start = ((block as HTMLOListElement).start || 1) + moved;
    // Die id bleibt am ersten Teil (Sprungziel), der Rest fängt oben auf der nächsten Seite an
    if (block.id) {
      shell.id = block.id;
      block.removeAttribute("id");
    }
    newPage();
    place(block);
    return true;
  }

  /** Bilder im Block bis auf 60 % verkleinern, damit sie noch auf die Seite passen (statt einer leeren Restseite). */
  function tryShrink(block: HTMLElement): boolean {
    const frames = [...block.querySelectorAll<HTMLElement>(".rahmen")];
    if (!frames.length || inhalt!.children.length === 0) return false;
    const orig = frames.map((f) => parseFloat(f.style.width));
    const grids = frames.map((f) => f.closest<HTMLElement>(".bild-mit-legende"));
    const set = (k: number) =>
      frames.forEach((f, i) => {
        f.style.width = `${orig[i]! * k}mm`;
        const g = grids[i];
        if (g) g.style.gridTemplateColumns = `${Math.min(orig[i]! * k, 90)}mm 1fr`;
      });
    inhalt!.appendChild(block);
    for (const k of [0.9, 0.8, 0.7, 0.6]) {
      set(k);
      if (fits()) return true;
    }
    set(1);
    block.remove();
    return false;
  }

  function place(block: HTMLElement): void {
    inhalt!.appendChild(block);
    if (fits()) return;
    block.remove();
    if (splittable(block) && trySplit(block)) return;
    if (tryShrink(block)) return;
    const carry = trailingHeadings();
    if (inhalt!.children.length > carry.length) {
      for (const c of carry) c.remove();
      newPage();
      for (const c of carry) inhalt!.appendChild(c);
      place(block);
      return;
    }
    inhalt!.appendChild(block);
    if (!fits()) warnungen.push(`Seite ${nr}: Block passt nicht auf eine Seite (${block.tagName.toLowerCase()}.${block.className})`);
  }

  for (const sec of [...fluss.children] as HTMLElement[]) {
    if (sec.classList.contains("titelseite") || sec.classList.contains("teil")) {
      titel = "";
      const s = newPage(sec.classList.contains("titelseite") ? "titel" : "teil");
      s.querySelector(".inhalt")!.replaceWith(...[...sec.children]);
      continue;
    }
    titel = sec.dataset.nr ? `${sec.dataset.nr} · ${sec.dataset.titel}` : (sec.dataset.titel ?? "");
    newPage();
    for (const block of [...sec.children] as HTMLElement[]) place(block);
  }

  const ziele: Record<string, number> = {};
  for (const el of ziel.querySelectorAll<HTMLElement>("[id]")) {
    const page = el.closest<HTMLElement>(".seite");
    if (page) ziele[el.id] = Number(page.dataset.seite);
  }
  return { seiten: nr, warnungen, ziele };
}

/** Inhaltsverzeichnis aus den Überschriften (Kapitel und Abschnitte) mit Platzhaltern für die Seitenzahl. */
export function buildToc(fluss: HTMLElement): void {
  const list = fluss.querySelector<HTMLElement>("ol.verzeichnis");
  if (!list) return;
  for (const sec of fluss.querySelectorAll<HTMLElement>("section.kapitel")) {
    const h1 = sec.querySelector("h1");
    if (!h1?.id) continue;
    const li = document.createElement("li");
    li.className = "stufe1";
    li.innerHTML = `<a><span class="knr"></span><span class="t"></span><span class="punkte"></span><span class="s">000</span></a>`;
    li.querySelector("a")!.setAttribute("href", `#${h1.id}`);
    li.querySelector("a")!.dataset.ziel = h1.id;
    li.querySelector(".knr")!.textContent = sec.dataset.kurz ?? "";
    li.querySelector(".t")!.textContent = sec.dataset.titel ?? "";
    list.appendChild(li);
    for (const h2 of sec.querySelectorAll("h2[id]")) {
      const sub = document.createElement("li");
      sub.className = "stufe2";
      sub.innerHTML = `<a><span class="t"></span><span class="punkte"></span><span class="s">000</span></a>`;
      sub.querySelector("a")!.setAttribute("href", `#${h2.id}`);
      sub.querySelector("a")!.dataset.ziel = h2.id;
      sub.querySelector(".t")!.textContent = h2.textContent ?? "";
      list.appendChild(sub);
    }
  }
}

export function fillToc(root: HTMLElement, ziele: Record<string, number>): string[] {
  const missing: string[] = [];
  for (const a of root.querySelectorAll<HTMLElement>("a[data-ziel]")) {
    const n = ziele[a.dataset.ziel ?? ""];
    if (!n) missing.push(a.dataset.ziel ?? "?");
    a.querySelector(".s")!.textContent = n ? String(n) : "–";
  }
  for (const a of root.querySelectorAll<HTMLElement>("[data-seitenverweis]")) {
    const n = ziele[a.dataset.seitenverweis ?? ""];
    a.textContent = n ? `S. ${n}` : "S. –";
  }
  return missing;
}
