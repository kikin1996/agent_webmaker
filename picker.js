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
    { id: "3NP - podkroví", short: "3. NP", polygon: "666,602 2048,442 2054,531 602,717" },
    { id: "2NP", short: "2. NP", polygon: "602,717 2054,531 2054,640 602,851" },
    { id: "1NP", short: "1. NP", polygon: "602,851 2054,640 2054,765 710,988" }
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
    // hranice odspodu: spodní hrana domu, 1/2 NP, 2/3 NP, 3 NP / střecha
    lines: [
      "430,800 600,860 710,995 2060,770 2110,760",
      "430,700 602,851 2054,640 2110,632",
      "430,580 602,717 2054,531 2110,523",
      "430,470 602,609 2048,442 2110,435"
    ]
  }
};

/* ========================================================================== */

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
      group.append(createTooltip(svg, polygon, floor.short, freeLabel(freeCount(floor.id)), scale));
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
  const { x1, x2, lines } = PICKER_CONFIG.intro;
  const parse = (line) => line.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  const bounds = lines.map(parse);
  const img = map.querySelector(".image-map__image");

  const run = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const pct = ([x, y]) => `${(x / w * 100).toFixed(3)}% ${(y / h * 100).toFixed(3)}%`;
    const poly = (points) => `polygon(${points.map(pct).join(", ")})`;

    // Spodní obrázek: všechno kromě sloupce nad domem
    img.style.clipPath = poly([[0, 0], [x1, 0], ...bounds[0], [x2, 0], [w, 0], [w, h], [0, h]]);

    // Vrstvy: mezi hranicí i a i+1, nejvyšší vrstva (střecha) až k hornímu okraji
    const bands = bounds.map((lower, i) => {
      const upper = bounds[i + 1] || [[x1, 0], [x2, 0]];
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
    map.append(layers);
    map.classList.add("is-intro");
    document.body.classList.add("is-picker-intro-run");

    const finish = () => {
      layers.remove();
      img.style.clipPath = "";
      map.classList.remove("is-intro");
      document.body.classList.remove("is-picker-intro", "is-picker-intro-run");
    };
    // poslední vrstva: zpoždění (n-1) × 0,17 s + délka pádu 0,72 s
    const timer = setTimeout(finish, (bands.length - 1) * 170 + 720 + 100);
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
      group.append(createTooltip(svg, shape, unitId, apartment ? `${apartment.layout} · ${formatArea(apartment.area)}` : "", scale));
    };

    const map = createImageMap(plan.image, `Půdorys ${floorLabels[floorId]}`, async (svg) => {
      const scale = svg.viewBox.baseVal.width / 1600;
      if (plan.svg) {
        // Oblasti bytů z SVG exportu půdorysů
        try {
          const text = await (await fetch(plan.svg)).text();
          const doc = new DOMParser().parseFromString(text, "image/svg+xml");
          doc.querySelectorAll("path[data-byt]").forEach((source) => {
            const unitId = PICKER_CONFIG.unitMap[source.dataset.byt];
            if (!unitId) return;
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", source.getAttribute("d"));
            makeSelectable(path, `Apartmán ${unitId}`, () => selectUnit(unitId));
            addUnit(svg, scale, unitId, path);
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
  const planSrc = PICKER_CONFIG.unitPlans[apartment.id] || planUnit?.karta;

  const specs = [
    ["Podlahová plocha", formatArea(apartment.area)],
    ["Podlaží", floorLabels[apartment.floor]],
    ["Dispozice", apartment.layoutLabel],
    ["Terasa / balkon", apartment.terrace === null ? "—" : formatArea(apartment.terrace)],
    ["Předzahrádka", apartment.garden === null ? "—" : formatArea(apartment.garden)],
    ["Sklep", formatArea(apartment.cellar)]
  ];

  document.querySelector("#detail-status").textContent = apartment.available ? "Volný" : "Rezervovaný";
  document.querySelector("#detail-status").classList.toggle("is-reserved", !apartment.available);
  document.querySelector("#detail-title").textContent = `Apartmán ${apartment.id}`;
  document.querySelector("#detail-price").textContent = formatPrice(apartment.price);
  document.querySelector("#detail-specs").innerHTML = specs
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("");
  document.querySelector("#detail-inquiry").href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;

  const media = document.querySelector("#detail-media");
  const caption = document.querySelector("#detail-media-caption");
  media.closest("figure").classList.toggle("is-plan", Boolean(planSrc && !planSrc.toLowerCase().endsWith(".pdf")));
  if (planSrc && !planSrc.toLowerCase().endsWith(".pdf")) {
    media.src = planSrc;
    media.alt = `Karta a půdorys apartmánu ${apartment.id}`;
    caption.textContent = `Půdorys apartmánu ${apartment.id}`;
  } else {
    media.src = apartmentPhotos[apartment.layout];
    media.alt = `Orientační vizualizace interiéru, dispozice ${apartment.layout}`;
    caption.textContent = `Orientační vizualizace · ${apartment.layout}`;
  }

  // Seznam místností z půdorysu
  const rooms = document.querySelector("#detail-rooms");
  rooms.hidden = !planUnit;
  if (planUnit) {
    const approx = planUnit.orientacni ? "cca " : "";
    rooms.querySelector("ul").innerHTML = planUnit.mistnosti
      .map(([name, area]) => `<li><span>${name}</span><span>${approx}${formatArea(area)}</span></li>`)
      .join("");
    rooms.querySelector("[data-role=note]").textContent = planUnit.orientacni
      ? "Plochy místností jsou orientační, upřesní je projektant."
      : "Užitné plochy místností bez balkonu a terasy.";
  }

  const pdf = planUnit?.kartaPdf || (planSrc?.toLowerCase().endsWith(".pdf") ? planSrc : null);
  const planLink = document.querySelector("#detail-plan");
  planLink.hidden = !pdf;
  if (pdf) planLink.href = pdf;
}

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
    <tr data-unit-id="${apartment.id}" tabindex="0">
      <th scope="row">${apartment.id}</th>
      <td>${floorLabels[apartment.floor]}</td>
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
