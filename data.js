// Sdílená data apartmánů — používá index.html i vyber-bytu.html

const apartmentPhotos = {
  "1+kk": "https://apartmany-marianska.cz/wp-content/uploads/2024/03/1kk_n1-min-scaled.jpg",
  "2+kk": "https://apartmany-marianska.cz/wp-content/uploads/2024/03/2kk_n1-min-scaled.jpg",
  "3+kk": "https://apartmany-marianska.cz/wp-content/uploads/2024/03/3kk_n1-min-scaled.jpg"
};

const apartments = [
  { id: "A1", floor: "1NP", layout: "2+kk", layoutLabel: "2+kk", area: 58.6, garden: 42, terrace: 31, cellar: 7.2, price: 10031000, available: true },
  { id: "A2", floor: "1NP", layout: "1+kk", layoutLabel: "1+kk", area: 27.1, garden: 21.5, terrace: 10.5, cellar: 5.2, price: 4551000, available: true },
  { id: "A3", floor: "1NP", layout: "2+kk", layoutLabel: "2+kk", area: 39.9, garden: 32.3, terrace: 15.9, cellar: 5.2, price: 6603000, available: true },
  { id: "A4", floor: "1NP", layout: "2+kk", layoutLabel: "2+kk", area: 45.9, garden: 31.3, terrace: 25.8, cellar: 5.25, price: 7905500, available: true },
  { id: "A5", floor: "2NP", layout: "3+kk", layoutLabel: "3+kk", area: 66.2, garden: null, terrace: 25.7, cellar: 7.2, price: 10582000, available: true },
  { id: "A6", floor: "2NP", layout: "2+kk", layoutLabel: "2+kk", area: 44.8, garden: null, terrace: 14, cellar: 5.25, price: 7010500, available: true },
  { id: "A7", floor: "2NP", layout: "2+kk", layoutLabel: "2+kk", area: 44.8, garden: null, terrace: 14, cellar: 5.25, price: 7010500, available: true },
  { id: "A8", floor: "2NP", layout: "3+kk", layoutLabel: "3+kk", area: 66.2, garden: null, terrace: 25.7, cellar: 7.2, price: 10582000, available: true },
  { id: "A9", floor: "3NP - podkroví", layout: "1+kk", layoutLabel: "1+kk", area: 32.4, garden: null, terrace: null, cellar: 5.25, price: 4636500, available: true },
  { id: "A10", floor: "3NP - podkroví", layout: "2+kk", layoutLabel: "2+kk", area: 41.1, garden: null, terrace: 5.2, cellar: 5.4, price: 6078500, available: true },
  { id: "A11", floor: "3NP - podkroví", layout: "2+kk", layoutLabel: "2+kk", area: 39.5, garden: null, terrace: 15, cellar: 5.4, price: 6352500, available: true },
  { id: "A12", floor: "3NP - podkroví", layout: "2+kk", layoutLabel: "2+kk", area: 44.8, garden: null, terrace: 15, cellar: 7.2, price: 7158000, available: true },
  { id: "A13", floor: "3NP - podkroví", layout: "1+kk", layoutLabel: "1+kk", area: 29.8, garden: null, terrace: 5.2, cellar: 5, price: 4533000, available: true },
  { id: "A14", floor: "3NP - podkroví", layout: "2+kk", layoutLabel: "2+kk", area: 43.6, garden: null, terrace: null, cellar: 7.2, price: 6246000, available: true }
];

const floorLabels = {
  "1NP": "1. NP",
  "2NP": "2. NP",
  "3NP - podkroví": "3. NP · podkroví"
};

const formatArea = (value) => `${new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2
}).format(value)} m²`;

const formatPrice = (value) => value === null
  ? "Cena na dotaz"
  : `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(value)} Kč`;
