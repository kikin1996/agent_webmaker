const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-navigation");

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  navigation.classList.toggle("is-open", !isExpanded);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    menuToggle.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  }
});

document.querySelector("#current-year").textContent = new Date().getFullYear();

/* --- Odhalování prvků při scrollu --- */
const revealItems = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: .12 });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-revealed"));
}

/* --- Tlačítko nahoru + aktivní položka menu --- */
const toTop = document.querySelector(".to-top");
const sectionLinks = [...navigation.querySelectorAll('a[href^="#"]:not(.navigation__contact)')];
const sections = sectionLinks.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);

const footer = document.querySelector(".site-footer");

function onScroll() {
  toTop?.classList.toggle("is-visible", window.scrollY > window.innerHeight * .8);
  if (toTop && footer) {
    // nad patičkou se tlačítko zastaví, aby nesplývalo s tmavým pozadím
    const overlap = window.innerHeight - footer.getBoundingClientRect().top;
    toTop.style.bottom = `${Math.max(34, overlap + 34)}px`;
  }
  const current = sections.filter((section) => section.getBoundingClientRect().top < window.innerHeight * .4).pop() || sections[0];
  sectionLinks.forEach((link) => link.classList.toggle("is-current", Boolean(current) && link.getAttribute("href") === `#${current.id}`));
}

window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* --- Poptávkový formulář: připraví e-mail prodejci --- */
const contactForm = document.querySelector("#contact-form");
contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(contactForm);
  const body = [
    `Jméno: ${data.get("name")}`,
    `Telefon: ${data.get("phone")}`,
    `E-mail: ${data.get("email")}`,
    "",
    data.get("message") || ""
  ].join("\n");
  window.location.href = `mailto:marketa.francova@bcas.cz?subject=${encodeURIComponent("Poptávka – Apartmány Mariánská")}&body=${encodeURIComponent(body)}`;
});

/* --- „Číst více“ u zkráceného textu (jen na mobilu) --- */
document.querySelectorAll(".read-more").forEach((button) => {
  const text = document.getElementById(button.getAttribute("aria-controls"));
  button.addEventListener("click", () => {
    const open = text.classList.toggle("is-open");
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Skrýt" : "Číst více";
  });
});
