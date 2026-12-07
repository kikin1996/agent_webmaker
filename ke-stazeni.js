// Stránka Ke stažení – seznam PDF karet bytů (data z data.js a pudorysy/byty.js)
(() => {
  const list = document.getElementById("downloads-list");
  if (!list || typeof apartments === "undefined" || typeof planUnits === "undefined") return;

  const statusLabel = { volny: "Volný", rezervovano: "Rezervováno", prodano: "Prodáno" };

  list.innerHTML = apartments.map((apartment) => {
    const unit = planUnits.find((item) => `A${item.cislo}` === apartment.id);
    if (!unit || !unit.kartaPdf) return "";
    const status = apartment.status || (apartment.available ? "volny" : "rezervovano");
    return `
      <li class="downloads__item">
        <a href="${unit.kartaPdf}" download>
          <span class="downloads__name">Apartmán ${apartment.id}</span>
          <span class="downloads__meta">${apartment.layout} · ${formatArea(apartment.area)} · ${floorLabels[apartment.floor] || apartment.floor}${status === "volny" ? "" : ` · ${statusLabel[status]}`}</span>
          <span class="downloads__type">PDF ↓</span>
        </a>
      </li>`;
  }).join("");
})();
