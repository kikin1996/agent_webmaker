/* Galerie vizualizací: mřížka náhledů, filtr exteriér / interiér a prohlížeč přes celou obrazovku.
   Fotky: img/vizualizace/<id>.webp (2400 px), náhledy img/vizualizace/nahledy/<id>.webp (900 px).
   Odkaz galerie.html#2kk-3 rovnou otevře danou fotku. */

const GALLERY = [
  { id: "ex-1", kind: "exterier", caption: "Exteriér · pohled od ulice" },
  { id: "ex-2", kind: "exterier", caption: "Exteriér · čelní pohled" },
  { id: "ex-3", kind: "exterier", caption: "Exteriér · jižní strana s balkony" },
  { id: "ex-4", kind: "exterier", caption: "Exteriér · letecký pohled" },
  { id: "1kk-1", kind: "interier", caption: "Interiér 1+kk · koupelna" },
  { id: "1kk-2", kind: "interier", caption: "Interiér 1+kk · obývací pokoj s kuchyní" },
  { id: "1kk-3", kind: "interier", caption: "Interiér 1+kk · obývací pokoj" },
  { id: "2kk-1", kind: "interier", caption: "Interiér 2+kk · ložnice" },
  { id: "2kk-2", kind: "interier", caption: "Interiér 2+kk · kuchyň a jídelna" },
  { id: "2kk-3", kind: "interier", caption: "Interiér 2+kk · obývací pokoj" },
  { id: "2kk-4", kind: "interier", caption: "Interiér 2+kk · koupelna" },
  { id: "3kk-1", kind: "interier", caption: "Interiér 3+kk · dětský pokoj" },
  { id: "3kk-2", kind: "interier", caption: "Interiér 3+kk · obývací pokoj s kuchyní" },
  { id: "3kk-3", kind: "interier", caption: "Interiér 3+kk · obývací pokoj" },
  { id: "3kk-4", kind: "interier", caption: "Interiér 3+kk · koupelna" },
  { id: "3kk-5", kind: "interier", caption: "Interiér 3+kk · ložnice" }
];

const grid = document.querySelector("#gallery-grid");
const lightbox = document.querySelector("#lightbox");
const lbImg = document.querySelector("#lightbox-img");
let visible = GALLERY;
let current = 0;
let lastFocus = null;

function renderGrid(filter) {
  visible = GALLERY.filter((item) => !filter || item.kind === filter);
  grid.innerHTML = visible.map((item, index) => `
    <li class="gallery-grid__item${item.kind === "exterier" ? " is-wide" : ""}">
      <button type="button" data-index="${index}" aria-label="Zvětšit: ${item.caption}">
        <img src="img/vizualizace/nahledy/${item.id}.webp" alt="${item.caption}" loading="lazy">
        <span>${item.caption}</span>
      </button>
    </li>`).join("");
}

function show(index) {
  current = (index + visible.length) % visible.length;
  const item = visible[current];
  lbImg.src = `img/vizualizace/${item.id}.webp`;
  lbImg.alt = item.caption;
  document.querySelector("#lightbox-caption").textContent = item.caption;
  document.querySelector("#lightbox-count").textContent = `${current + 1} / ${visible.length}`;
  history.replaceState(null, "", `#${item.id}`);
  // předem načíst sousední fotky
  [current - 1, current + 1].forEach((i) => { new Image().src = `img/vizualizace/${visible[(i + visible.length) % visible.length].id}.webp`; });
}

function open(index) {
  lastFocus = document.activeElement;
  lightbox.hidden = false;
  document.body.classList.add("is-lightbox");
  show(index);
  lightbox.querySelector("[data-action=close]").focus();
}

function close() {
  lightbox.hidden = true;
  document.body.classList.remove("is-lightbox");
  history.replaceState(null, "", location.pathname);
  lastFocus?.focus?.();
}

grid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-index]");
  if (button) open(Number(button.dataset.index));
});

lightbox.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "close") close();
  else if (action === "prev") show(current - 1);
  else if (action === "next") show(current + 1);
  else if (event.target === lightbox) close();
});

document.addEventListener("keydown", (event) => {
  if (lightbox.hidden) return;
  if (event.key === "Escape") close();
  if (event.key === "ArrowLeft") show(current - 1);
  if (event.key === "ArrowRight") show(current + 1);
});

// tažení prstem doleva/doprava na mobilu
let touchX = null;
lightbox.addEventListener("touchstart", (event) => { touchX = event.touches[0].clientX; }, { passive: true });
lightbox.addEventListener("touchend", (event) => {
  if (touchX === null) return;
  const dx = event.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
  touchX = null;
});

document.querySelector(".gallery-filter").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  document.querySelectorAll(".gallery-filter button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  renderGrid(button.dataset.filter);
});

renderGrid("");

// galerie.html#2kk-3 → rovnou otevřít fotku
const fromHash = GALLERY.findIndex((item) => item.id === decodeURIComponent(location.hash.slice(1)));
if (fromHash >= 0) open(fromHash);
