/* ==========================================================================
   VÝBĚR BYTU — konfigurace souřadnic
   --------------------------------------------------------------------------
   Souřadnice se zadávají v pixelech VŮČI PŮVODNÍMU OBRÁZKU (ne vůči obrazovce).
   Formát polygonu: "x,y x,y x,y ..." — body v pořadí po obvodu.
   Dokud je polygon prázdný (""), na obrázku se nekreslí a patro / byt
   se vybírá tlačítky nad obrázkem.

   JAK ZÍSKAT SOUŘADNICE: otevřete vyber-bytu.html?edit
   → klikáním do obrázku naklikáte body polygonu a zkopírujete je sem.

   Aktuální hodnoty jsou ODHAD (patra na fotce) a SCHÉMA (půdorysy pater
   v plans/*.svg). Po dodání skutečných půdorysů vyměňte obrázek
   a překreslete polygony bytů.
   ========================================================================== */

const PICKER_CONFIG = {
  // Fotka / vizualizace budovy, na které se klikají patra (2560 × 1438 px)
  buildingImage: "img/vizualizace/ex-4-picker.webp",

  floors: [
    // Obrys patra se dopočítá z hranic animace (intro.lines[band] a [band + 1]),
    // upravují se v tools/editor-pater.html. Ruční obrys: vyplňte polygon a smažte band.
    { id: "3NP - podkroví", short: "3. NP", band: 2, toRoof: true, polygon: "" },   // podkroví i se střechou
    { id: "2NP", short: "2. NP", band: 1, polygon: "" },
    { id: "1NP", short: "1. NP", band: 0, polygon: "" }
  ],

  // Půdorysy pater z exportu agent_2d_pudorysy (složka pudorysy/).
  // `svg` obsahuje pro každý byt <path class="byt" data-byt="N"> = klikací oblast.
  // Místo `svg` lze zadat `units: { A1: "x,y x,y …" }` (polygony v pixelech obrázku).
  floorPlans: {
    "1NP": { image: "pudorysy/podlazi/1NP.jpg", svg: "pudorysy/podlazi/1NP.svg" },
    "2NP": { image: "pudorysy/podlazi/2NP.jpg", svg: "pudorysy/podlazi/2NP.svg" },
    "3NP - podkroví": { image: "pudorysy/podlazi/3NP.jpg", svg: "pudorysy/podlazi/3NP.svg" }
  },

  // Párování: číslo BYTu z půdorysů → označení bytu v ceníku.
  // ZATÍM VÝCHOZÍ (BYT n = An), čeká na ověření ploch u klientky.
  unitMap: { 1: "A1", 2: "A2", 3: "A3", 4: "A4", 5: "A5", 6: "A6", 7: "A7", 8: "A8", 9: "A9", 10: "A10", 11: "A11", 12: "A12", 13: "A13", 14: "A14" },

  // Půdorysy jednotlivých bytů (obrázek nebo PDF) — klíč = označení bytu.
  // Karty z exportu se doplní automaticky z pudorysy/byty.js.
  unitPlans: {},

  // Úvodní animace „dům padá po patrech“ (pixely obrázku budovy).
  // Sloupec x1–x2 nad spodní hranou domu se nejdřív skryje a pak do něj
  // odspodu nahoru dopadají vrstvy oddělené hranicemi pater.
  intro: {
    x1: 430,
    x2: 2110,
    // hranice odspodu: spodní hrana domu, 1/2 NP, 2/3 NP (3. NP sahá i se střechou až po `roof`)
    lines: [
      "458,760 789,1127 2194,831 2201,775 2064,707",
      "458,645 685,849 2064,621",
      "458,507 679,699 2086,494"
    ],
    // horní obrys střechy (zleva doprava) – nad ním je už okolí
    roof: "430,440 540,247 1912,128 2000,250 2110,420"
  }
};

/* ========================================================================== */

// Obrysy pater = pásy mezi hranicemi animace
PICKER_CONFIG.floors.forEach((floor) => {
  const { lines, roof } = PICKER_CONFIG.intro;
  const top = floor.toRoof ? roof : lines[floor.band + 1];
  if (floor.band === undefined || !top) return;
  const parse = (line) => line.trim().split(/\s+/);
  floor.polygon = [...parse(lines[floor.band]), ...parse(top).reverse()].join(" ");
});

const SVG_NS = "http://www.w3.org/2000/svg";
const CONTACT_EMAIL = "marketa.francova@bcas.cz";
const EDIT_MODE = new URLSearchParams(location.search).has("edit");

const stage = document.querySelector("#picker-stage");
const subtitle = document.querySelector("#picker-subtitle");
const backButton = document.querySelector("#picker-back");
const floorButtons = document.querySelector("#picker-floor-buttons");
const detail = document.querySelector("#picker-detail");
const tableBody = document.querySelector("#picker-table-body");

let selectedFloor = null;
let selectedUnit = null;

const unitsOnFloor = (floorId) => apartments.filter((apartment) => apartment.floor === floorId);
const freeCount = (floorId) => unitsOnFloor(floorId).filter((apartment) => apartment.available).length;

function freeLabel(count) {
  if (count === 1) return "1 volný byt";
  if (count >= 2 && count <= 4) return `${count} volné byty`;
  return `${count} volných bytů`;
}

/* --- Menu a rok v patičce (sdílené s hlavní stránkou) --- */
const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-navigation");

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  navigation.classList.toggle("is-open", !isExpanded);
});

document.querySelector("#current-year").textContent = new Date().getFullYear();

/* --- Pomocné funkce pro obrázek s SVG vrstvou --- */

// Vytvoří obrázek a nad něj SVG, jehož viewBox odpovídá pixelům obrázku.
function createImageMap(src, alt, onReady, editContext) {
  const wrap = document.createElement("div");
  wrap.className = "image-map";

  const img = document.createElement("img");
  img.alt = alt;
  img.className = "image-map__image";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "image-map__overlay");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

  img.addEventListener("load", () => {
    svg.setAttribute("viewBox", `0 0 ${img.naturalWidth} ${img.naturalHeight}`);
    onReady(svg, img);
    if (EDIT_MODE) attachEditor(svg, editContext, img);
  });

  img.src = src;
  wrap.append(img, svg);
  return wrap;
}

function makeSelectable(shape, label, onSelect) {
  shape.setAttribute("tabindex", "0");
  shape.setAttribute("role", "button");
  shape.setAttribute("aria-label", label);
  shape.addEventListener("click", onSelect);
  shape.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  });
  return shape;
}

function createPolygon(points, label, onSelect) {
  const polygon = document.createElementNS(SVG_NS, "polygon");
  polygon.setAttribute("points", points.trim());
  return makeSelectable(polygon, label, onSelect);
}

// Data z exportu půdorysů (pudorysy/byty.js) k bytu z ceníku
function planUnitFor(apartmentId) {
  if (typeof planUnits === "undefined") return null;
  const entry = Object.entries(PICKER_CONFIG.unitMap).find(([, id]) => id === apartmentId);
  return entry ? planUnits.find((unit) => unit.cislo === Number(entry[0])) : null;
}

// Štítek nad fotkou/půdorysem (HTML, cihlový obdélník) – ukáže se při najetí na oblast
function attachTip(svg, shape, title, text) {
  const wrap = svg.parentElement;
  let tip = wrap.querySelector(".image-map__tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "image-map__tip";
    tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = "<strong></strong><span></span>";
    tip.hidden = true;
    wrap.append(tip);
  }
  const show = () => {
    const box = shape.getBBox();
    const vb = svg.viewBox.baseVal;
    const left = Math.min((box.x + box.width * 0.4) / vb.width * 100, 72);
    tip.style.left = `${left}%`;
    tip.style.top = `${(box.y + box.height / 2) / vb.height * 100}%`;
    tip.querySelector("strong").textContent = title;
    tip.querySelector("span").textContent = text;
    tip.hidden = false;
  };
  const hide = () => { tip.hidden = true; };
  shape.addEventListener("mouseenter", show);
  shape.addEventListener("focus", show);
  shape.addEventListener("mouseleave", hide);
  shape.addEventListener("blur", hide);
}

// „11 volných bytů z 13“
function freeOfLabel(floorId) {
  const free = freeCount(floorId);
  const total = unitsOnFloor(floorId).length;
  const word = free === 1 ? "volný byt" : free >= 2 && free <= 4 ? "volné byty" : "volných bytů";
  return `${free} ${word} z ${total}`;
}

// (původní SVG štítek – už se nepoužívá)
// Štítek, který se ukáže při najetí myší na polygon (vpravo od jeho středu)
function createTooltip(svg, polygon, title, text, scale) {
  const box = polygon.getBBox();
  const width = 170 * scale;
  const height = 58 * scale;
  const x = Math.min(box.x + box.width * 0.62, svg.viewBox.baseVal.width - width - 8);
  const y = box.y + box.height / 2 - height / 2;

  const group = document.createElementNS(SVG_NS, "g");
  group.setAttribute("class", "image-map__tooltip");

  const rect = document.createElementNS(SVG_NS, "rect");
  Object.entries({ x, y, width, height, rx: 4 * scale }).forEach(([key, value]) => rect.setAttribute(key, value));

  const titleText = document.createElementNS(SVG_NS, "text");
  titleText.setAttribute("x", x + width / 2);
  titleText.setAttribute("y", y + height * 0.4);
  titleText.setAttribute("font-size", 22 * scale);
  titleText.setAttribute("class", "image-map__tooltip-title");
  titleText.textContent = title;

  const subText = document.createElementNS(SVG_NS, "text");
  subText.setAttribute("x", x + width / 2);
  subText.setAttribute("y", y + height * 0.76);
  subText.setAttribute("font-size", 15 * scale);
  subText.textContent = text;

  group.append(rect, titleText, subText);
  return group;
}

/* --- Editační režim (vyber-bytu.html?edit): naklikání souřadnic --- */

const editor = { svg: null, points: [], draft: null, panel: null };

function buildEditorPanel() {
  const panel = document.createElement("aside");
  panel.className = "coord-editor";
  panel.innerHTML = `
    <p class="coord-editor__title">Režim úprav souřadnic</p>
    <p class="coord-editor__context" data-role="context"></p>
    <p class="coord-editor__help">Klikejte do obrázku po obvodu oblasti. Patra přepínejte tlačítky nad obrázkem.</p>
    <p class="coord-editor__cursor" data-role="cursor">Kurzor: —</p>
    <textarea data-role="output" rows="3" readonly placeholder="Zatím žádné body"></textarea>
    <div class="coord-editor__actions">
      <button type="button" data-action="copy">Kopírovat</button>
      <button type="button" data-action="undo">Zpět bod</button>
      <button type="button" data-action="clear">Vymazat</button>
    </div>`;
  panel.addEventListener("click", (event) => {
    const action = event.target.dataset.action;
    if (action === "undo") editor.points.pop();
    if (action === "clear") editor.points = [];
    if (action === "copy") {
      const output = panel.querySelector("[data-role=output]");
      output.select();
      navigator.clipboard?.writeText(output.value).catch(() => document.execCommand("copy"));
      event.target.textContent = "Zkopírováno ✓";
      setTimeout(() => { event.target.textContent = "Kopírovat"; }, 1400);
    }
    drawDraft();
  });
  document.body.append(panel);
  return panel;
}

function drawDraft() {
  editor.panel.querySelector("[data-role=output]").value = editor.points.map((point) => point.join(",")).join(" ");
  if (!editor.draft) return;
  const scale = editor.svg.viewBox.baseVal.width / 1600;
  editor.draft.replaceChildren();
  const shape = document.createElementNS(SVG_NS, "polygon");
  shape.setAttribute("points", editor.points.map((point) => point.join(",")).join(" "));
  shape.setAttribute("class", "coord-editor__shape");
  editor.draft.append(shape);
  editor.points.forEach(([x, y]) => {
    const dot = document.createElementNS(SVG_NS, "circle");
    Object.entries({ cx: x, cy: y, r: 7 * scale }).forEach(([key, value]) => dot.setAttribute(key, value));
    editor.draft.append(dot);
  });
}

function attachEditor(svg, context, img) {
  editor.panel = editor.panel || buildEditorPanel();
  editor.svg = svg;
  editor.points = [];
  editor.panel.querySelector("[data-role=context]").textContent = `${context} · obrázek ${img.naturalWidth} × ${img.naturalHeight} px`;

  editor.draft = document.createElementNS(SVG_NS, "g");
  editor.draft.setAttribute("class", "coord-editor__draft");
  svg.append(editor.draft);
  svg.classList.add("is-editing");

  const toImagePoint = (event) => {
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const mapped = point.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.round(mapped.x), Math.round(mapped.y)];
  };

  // Zachytí klik dřív, než se dostane k polygonu patra / bytu
  svg.addEventListener("click", (event) => {
    event.stopPropagation();
    editor.points.push(toImagePoint(event));
    drawDraft();
  }, true);

  svg.addEventListener("mousemove", (event) => {
    editor.panel.querySelector("[data-role=cursor]").textContent = `Kurzor: ${toImagePoint(event).join(", ")}`;
  });

  drawDraft();
}

/* --- Pohled: budova --- */

function renderBuilding() {
  const view = document.createElement("div");
  view.className = "picker-view";

  const map = createImageMap(PICKER_CONFIG.buildingImage, "Apartmánový dům Mariánská", (svg) => {
    const scale = svg.viewBox.baseVal.width / 1600;
    PICKER_CONFIG.floors.forEach((floor) => {
      if (!floor.polygon.trim()) return;
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "image-map__area");
      const polygon = createPolygon(floor.polygon, `${floor.short} — ${freeLabel(freeCount(floor.id))}`, () => selectFloor(floor.id));
      group.append(polygon);
      svg.append(group);
      attachTip(svg, polygon, floor.short.replace(" ", ""), freeOfLabel(floor.id));
    });
  }, "Budova → PICKER_CONFIG.floors[…].polygon");

  if (playIntro) {
    playIntro = false;
    startIntro(map);
  }

  view.append(map);
  return view;
}

/* --- Úvodní animace: patra dopadají na dům odspodu nahoru --- */

// Při prvním načtení (ne v editaci, ne při odkazu na byt, ne při omezení pohybu)
let playIntro = !EDIT_MODE
  && !location.hash
  && !matchMedia("(prefers-reduced-motion: reduce)").matches;

function startIntro(map) {
  const { x1, x2, lines, roof } = PICKER_CONFIG.intro;
  const parse = (line) => line.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  const bounds = lines.map(parse);
  const img = map.querySelector(".image-map__image");

  const run = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const pct = ([x, y]) => `${(x / w * 100).toFixed(3)}% ${(y / h * 100).toFixed(3)}%`;
    const poly = (points) => `polygon(${points.map(pct).join(", ")})`;

    // Celá fotka (okolí) je nejdřív skrytá a objeví se až po dopadu střechy (CSS)

    // Vrstvy: mezi hranicí i a i+1, nejvyšší vrstva (střecha) po obrys střechy
    const bands = bounds.map((lower, i) => {
      const upper = bounds[i + 1] || (roof ? parse(roof) : [[x1, 0], [x2, 0]]);
      // spodní hrana o 3 px níž, aby mezi vrstvami nebyly vidět švy
      return [...lower.map(([x, y]) => [x, y + 3]), ...[...upper].reverse()];
    });

    const layers = document.createElement("div");
    layers.className = "picker-intro";
    layers.setAttribute("aria-hidden", "true");
    bands.forEach((band, i) => {
      const layer = document.createElement("img");
      layer.src = img.src;
      layer.alt = "";
      layer.style.clipPath = poly(band);
      layer.style.setProperty("--i", i);
      layers.append(layer);
    });
    // časování: patra padají po 0,25 s, pád trvá 0,8 s, pak se 2,4 s rozsvěcí okolí
    const STAGGER = 250, DROP = 800, SURROUND = 2400;
    const surroundAt = (bands.length - 1) * STAGGER + DROP - 100;
    map.style.setProperty("--intro-stagger", `${STAGGER}ms`);
    map.style.setProperty("--intro-drop", `${DROP}ms`);
    map.style.setProperty("--intro-surround-at", `${surroundAt}ms`);
    map.style.setProperty("--intro-surround", `${SURROUND}ms`);

    map.append(layers);
    map.classList.add("is-intro");
    document.body.classList.add("is-picker-intro-run");

    let readyTimer = 0;
    const finish = () => {
      clearTimeout(readyTimer);
      layers.remove();
      map.classList.remove("is-intro", "is-intro-ready");
      document.body.classList.remove("is-picker-intro", "is-picker-intro-run");
    };
    const timer = setTimeout(finish, surroundAt + SURROUND + 100);
    // patra jdou rozkliknout hned, jak se začne objevovat okolí
    readyTimer = setTimeout(() => map.classList.add("is-intro-ready"), surroundAt);
    map.addEventListener("pointerdown", () => { clearTimeout(timer); finish(); }, { once: true });
  };

  // Tlačítka pater se objeví postupně spolu s patry (spodní první)
  const buttons = [...floorButtons.querySelectorAll("button")];
  buttons.forEach((button, i) => button.style.setProperty("--i", buttons.length - 1 - i));
  document.body.classList.add("is-picker-intro");

  img.addEventListener("load", run, { once: true });
  // pojistka: když se obrázek nenačte, nic nesmí zůstat skryté
  img.addEventListener("error", () => document.body.classList.remove("is-picker-intro"), { once: true });
}

/* --- Pohled: patro --- */

function renderFloor(floorId) {
  const view = document.createElement("div");
  view.className = "picker-view";
  const plan = PICKER_CONFIG.floorPlans[floorId];

  if (plan && plan.image) {
    const addUnit = (svg, scale, unitId, shape) => {
      const apartment = apartments.find((item) => item.id === unitId);
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "image-map__area image-map__area--unit");
      group.dataset.unitId = unitId;
      group.append(shape);
      svg.append(group);
      attachTip(svg, shape, unitId, apartment
        ? `${apartment.layout} · ${formatArea(apartment.area)} · ${apartment.available ? "volný" : "rezervovaný"}`
        : "");
      return group;
    };

    const map = createImageMap(plan.image, `Půdorys ${floorLabels[floorId]}`, async (svg) => {
      const scale = svg.viewBox.baseVal.width / 1600;
      if (plan.svg) {
        // Oblasti bytů z SVG exportu půdorysů
        try {
          const text = await (await fetch(plan.svg)).text();
          const doc = new DOMParser().parseFromString(text, "image/svg+xml");
          // byt (místnosti) = hlavní oblast; venkovní plochy se přidají do stejné skupiny,
          // takže se při najetí zvýrazní byt i jeho terasa / balkon / předzahrádka
          const groups = {};
          doc.querySelectorAll("path.byt[data-byt]").forEach((source) => {
            const unitId = PICKER_CONFIG.unitMap[source.dataset.byt];
            if (!unitId) return;
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", source.getAttribute("d"));
            makeSelectable(path, `Apartmán ${unitId}`, () => selectUnit(unitId));
            groups[unitId] = { group: addUnit(svg, scale, unitId, path), main: path };
          });
          doc.querySelectorAll("path.venkovni[data-byt]").forEach((source) => {
            const unitId = PICKER_CONFIG.unitMap[source.dataset.byt];
            const target = groups[unitId];
            if (!target) return;
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", source.getAttribute("d"));
            path.setAttribute("class", `venkovni venkovni--${source.dataset.druh || "plocha"}`);
            path.addEventListener("click", () => selectUnit(unitId));
            target.group.prepend(path);
            // štítek se ukáže u bytu i při najetí na jeho venkovní plochu
            path.addEventListener("mouseenter", () => target.main.dispatchEvent(new Event("mouseenter")));
            path.addEventListener("mouseleave", () => target.main.dispatchEvent(new Event("mouseleave")));
          });
        } catch {
          // bez SVG zůstane půdorys jen jako obrázek; byty jdou vybrat v tabulce
        }
      }
      Object.entries(plan.units || {}).forEach(([unitId, points]) => {
        if (!points.trim()) return;
        addUnit(svg, scale, unitId, createPolygon(points, `Apartmán ${unitId}`, () => selectUnit(unitId)));
      });
      syncSelectedUnit();
    }, `Půdorys ${floorLabels[floorId]} → PICKER_CONFIG.floorPlans["${floorId}"].units.…`);
    view.append(map);
  } else {
    // Náhradní zobrazení, dokud není půdorys patra
    const grid = document.createElement("div");
    grid.className = "floor-units";
    unitsOnFloor(floorId).forEach((apartment) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "floor-unit";
      button.dataset.unitId = apartment.id;
      button.innerHTML = `
        <span class="floor-unit__id">${apartment.id}</span>
        <span class="floor-unit__layout">${apartment.layoutLabel}</span>
        <span class="floor-unit__meta">${formatArea(apartment.area)} <i>·</i> ${formatPrice(apartment.price)}</span>
        <span class="floor-unit__status${apartment.available ? "" : " is-reserved"}">${apartment.available ? "Volný" : "Rezervovaný"}</span>`;
      button.addEventListener("click", () => selectUnit(apartment.id));
      grid.append(button);
    });
    view.append(grid);
  }

  return view;
}

/* --- Přepínání pohledů --- */

function showView(view, direction) {
  view.classList.add(direction === "left" ? "is-entering-left" : "is-entering-right");
  stage.replaceChildren(view);
}

function selectFloor(floorId, unitId) {
  const changed = selectedFloor !== floorId;
  selectedFloor = floorId;
  selectedUnit = unitId || unitsOnFloor(floorId)[0]?.id || null;
  if (changed) showView(renderFloor(floorId), "right");
  updateChrome();
  syncSelectedUnit();
  renderDetail();
}

function backToBuilding() {
  selectedFloor = null;
  selectedUnit = null;
  showView(renderBuilding(), "left");
  updateChrome();
  renderDetail();
}

function selectUnit(unitId) {
  selectedUnit = unitId;
  syncSelectedUnit();
  renderDetail();
  detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function syncSelectedUnit() {
  stage.querySelectorAll("[data-unit-id]").forEach((element) => {
    const isSelected = element.dataset.unitId === selectedUnit;
    element.classList.toggle("is-selected", isSelected);
    if (element.tagName === "BUTTON") element.setAttribute("aria-pressed", String(isSelected));
  });
  tableBody.querySelectorAll("tr").forEach((row) => row.classList.toggle("is-selected", row.dataset.unitId === selectedUnit));
  // mobil: posuvný půdorys se natočí na vybraný byt
  const area = stage.scrollWidth > stage.clientWidth + 4 && stage.querySelector(".image-map__area--unit.is-selected");
  if (area) {
    const box = area.getBoundingClientRect();
    stage.scrollLeft += box.left + box.width / 2 - stage.getBoundingClientRect().left - stage.clientWidth / 2;
  }
}

function updateChrome() {
  backButton.hidden = !selectedFloor;
  subtitle.textContent = selectedFloor
    ? `${floorLabels[selectedFloor]} — klikněte na apartmán.`
    : "Klikněte na patro budovy nebo vyberte apartmán v tabulce níže.";
  floorButtons.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.floor === selectedFloor));
  });
}

/* --- Detail bytu --- */

function renderDetail() {
  const apartment = apartments.find((item) => item.id === selectedUnit);
  detail.hidden = !apartment;
  if (!apartment) return;

  const subject = encodeURIComponent(`Nezávazný dotaz – apartmán ${apartment.id}`);
  const body = encodeURIComponent(`Dobrý den,\n\nmám zájem o více informací k apartmánu ${apartment.id} (${apartment.layoutLabel}, ${formatArea(apartment.area)}), ${floorLabels[apartment.floor]}.\n\nProsím o potvrzení aktuální ceny a dostupnosti.\n\nDěkuji.`);
  const planUnit = planUnitFor(apartment.id);
  const $ = (sel) => document.querySelector(sel);
  const floorShort = floorLabels[apartment.floor].replace(" · podkroví", "").replace(". ", ".");

  // hlavička (cihlový box)
  $("#detail-title").textContent = `Byt č. ${apartment.id}`;
  $("#detail-sub").textContent = `${apartment.layoutLabel} / ${floorShort} / ${formatArea(apartment.area)}`;
  // stav: v data.js lze u bytu doplnit status: "volny" | "rezervovano" | "prodano"
  const status = apartment.status || (apartment.available ? "volny" : "rezervovano");
  $("#detail-status").textContent = { volny: "Volný", rezervovano: "Rezervováno", prodano: "Prodáno" }[status];
  $("#detail-status").dataset.status = status;
  $("#detail-price").textContent = formatPrice(apartment.price);
  $("#detail-inquiry").href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;

  // místnosti z půdorysu + plochy z ceníku
  const approx = planUnit?.orientacni ? "cca " : "";
  const row = (code, name, value, cls = "") =>
    `<tr${cls ? ` class="${cls}"` : ""}><td>${code}</td><td>${name}</td><td>${value}</td></tr>`;
  const rows = [];
  if (planUnit) {
    planUnit.mistnosti.forEach(([code, name, area]) => rows.push(row(code, name.toLowerCase(), area === null ? "" : approx + formatArea(area))));
  }
  rows.push(row("", "Podlahová plocha", formatArea(apartment.area), "is-sum"));
  // venkovní plochy: název z půdorysů (terasa / balkon / předzahrádka), plocha z ceníku
  if (planUnit?.venkovni) {
    planUnit.venkovni.forEach(([name, area]) => rows.push(row("", name, formatArea(area))));
  } else {
    if (apartment.terrace !== null) rows.push(row("", "terasa / balkon", formatArea(apartment.terrace)));
    if (apartment.garden !== null) rows.push(row("", "předzahrádka", formatArea(apartment.garden)));
  }
  if (apartment.cellar !== null) rows.push(row("", "sklep", formatArea(apartment.cellar)));
  $("#detail-rooms").innerHTML = `<tbody>${rows.join("")}</tbody>`;
  $("#detail-note").textContent = planUnit?.orientacni
    ? "Plochy místností jsou orientační, upřesní je projektant."
    : "";

  // půdorys bytu (cihlový, bez pozadí); bez půdorysu orientační vizualizace
  const media = $("#detail-media");
  const planImage = PICKER_CONFIG.unitPlans[apartment.id] || planUnit?.pudorys;
  media.closest("figure").classList.toggle("is-photo", !planImage);
  media.src = planImage || apartmentPhotos[apartment.layout];
  media.alt = planImage ? `Půdorys bytu ${apartment.id}` : `Orientační vizualizace interiéru, dispozice ${apartment.layout}`;

  const pdf = planUnit?.kartaPdf;
  $("#detail-plan").hidden = !pdf;
  if (pdf) $("#detail-plan").href = pdf;

  // navigace: předchozí / zpět na patro / další
  const index = apartments.indexOf(apartment);
  const prev = apartments[index - 1];
  const next = apartments[index + 1];
  const setNav = (id, target, label) => {
    const button = $(id);
    button.hidden = !target;
    button.querySelector("[data-role=label]").textContent = label;
  };
  setNav("#detail-prev", prev, prev ? `Byt ${prev.id}` : "");
  setNav("#detail-next", next, next ? `Byt ${next.id}` : "");
  setNav("#detail-up", true, `Zpět na ${floorShort}`);
}

document.querySelector("#detail-prev").addEventListener("click", () => {
  const prev = apartments[apartments.findIndex((a) => a.id === selectedUnit) - 1];
  if (prev) selectFloor(prev.floor, prev.id);
});
document.querySelector("#detail-next").addEventListener("click", () => {
  const next = apartments[apartments.findIndex((a) => a.id === selectedUnit) + 1];
  if (next) selectFloor(next.floor, next.id);
});
document.querySelector("#detail-up").addEventListener("click", () => {
  document.querySelector("#picker-stage").scrollIntoView({ behavior: "smooth", block: "center" });
});

/* --- Tabulka všech bytů --- */

const tableFilters = document.querySelector("#table-filters");
const tableCount = document.querySelector("#table-count");
const tableReset = document.querySelector("#table-reset");
const tableEmpty = document.querySelector("#table-empty");
const tableSort = { key: "id", direction: 1 };
const floorOrder = ["1NP", "2NP", "3NP - podkroví"];

function filteredApartments() {
  const form = new FormData(tableFilters);
  const layout = form.get("layout");
  const floor = form.get("floor");
  const maxPrice = Number(form.get("maxPrice")) || Infinity;

  const sortValue = (apartment) => {
    if (tableSort.key === "id") return Number(apartment.id.slice(1));
    if (tableSort.key === "floor") return floorOrder.indexOf(apartment.floor);
    return apartment[tableSort.key] ?? -1;
  };

  return apartments
    .filter((apartment) => !layout || apartment.layout === layout)
    .filter((apartment) => !floor || apartment.floor === floor)
    .filter((apartment) => apartment.price === null || apartment.price <= maxPrice)
    .filter((apartment) => !form.has("garden") || apartment.garden !== null)
    .filter((apartment) => !form.has("available") || apartment.available)
    .sort((a, b) => {
      const x = sortValue(a);
      const y = sortValue(b);
      const result = typeof x === "string" ? x.localeCompare(y, "cs") : x - y;
      return (result || Number(a.id.slice(1)) - Number(b.id.slice(1))) * tableSort.direction;
    });
}

function isFiltered() {
  const form = new FormData(tableFilters);
  return Boolean(form.get("layout") || form.get("floor") || form.get("maxPrice") || form.has("garden") || form.has("available"));
}

function unitCountLabel(count) {
  if (count === 1) return "1 apartmán";
  if (count >= 2 && count <= 4) return `${count} apartmány`;
  return `${count} apartmánů`;
}

function renderTable() {
  const visible = filteredApartments();
  tableCount.textContent = `Zobrazeno ${unitCountLabel(visible.length)} z ${apartments.length}`;
  tableReset.hidden = !isFiltered();
  tableEmpty.hidden = visible.length > 0;

  document.querySelectorAll(".picker-table thead th").forEach((th) => {
    const button = th.querySelector("[data-sort]");
    if (!button) return;
    if (button.dataset.sort === tableSort.key) {
      th.setAttribute("aria-sort", tableSort.direction === 1 ? "ascending" : "descending");
    } else {
      th.removeAttribute("aria-sort");
    }
  });

  tableBody.innerHTML = visible.map((apartment) => `
    <tr data-unit-id="${apartment.id}" data-status="${apartment.status || (apartment.available ? "volny" : "rezervovano")}" tabindex="0">
      <th scope="row">${apartment.id}</th>
      <td>${floorLabels[apartment.floor].replace(" · ", "<span class=\"hide-mobile\"> · ")}${floorLabels[apartment.floor].includes(" · ") ? "</span>" : ""}</td>
      <td>${apartment.layoutLabel}</td>
      <td>${formatArea(apartment.area)}</td>
      <td>${apartment.terrace === null ? "—" : formatArea(apartment.terrace)}</td>
      <td>${apartment.garden === null ? "—" : formatArea(apartment.garden)}</td>
      <td class="picker-table__price">${formatPrice(apartment.price)}</td>
      <td><span class="picker-table__status${apartment.available ? "" : " is-reserved"}">${apartment.available ? "Volný" : "Rezervovaný"}</span></td>
    </tr>`).join("");

  tableBody.querySelectorAll("tr").forEach((row) => {
    const open = () => {
      const apartment = apartments.find((item) => item.id === row.dataset.unitId);
      selectFloor(apartment.floor, apartment.id);
      document.querySelector("#picker-top").scrollIntoView({ behavior: "smooth" });
    };
    row.addEventListener("click", open);
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter") open();
    });
  });

  syncSelectedUnit();
}

tableFilters.addEventListener("change", renderTable);
tableFilters.addEventListener("submit", (event) => event.preventDefault());

tableReset.addEventListener("click", () => {
  tableFilters.reset();
  renderTable();
});

document.querySelectorAll(".picker-table [data-sort]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.sort;
    tableSort.direction = tableSort.key === key ? -tableSort.direction : 1;
    tableSort.key = key;
    renderTable();
  });
});

/* --- Tlačítka pater (vždy dostupná, i bez souřadnic a na mobilu) --- */

function renderFloorButtons() {
  floorButtons.innerHTML = PICKER_CONFIG.floors.map((floor) => `
    <button type="button" data-floor="${floor.id}" aria-pressed="false">
      <strong>${floor.short}</strong><span>${freeLabel(freeCount(floor.id))}</span>
    </button>`).join("");
  floorButtons.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => selectFloor(button.dataset.floor));
  });
}

backButton.addEventListener("click", backToBuilding);

renderFloorButtons();
renderTable();

// Odkaz typu vyber-bytu.html#A5 rovnou otevře daný byt
const initialUnit = apartments.find((apartment) => apartment.id === decodeURIComponent(location.hash.slice(1)));
if (initialUnit) {
  selectFloor(initialUnit.floor, initialUnit.id);
} else {
  backToBuilding();
}
