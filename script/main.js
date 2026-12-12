// Navbar
(() => {
  const pill = document.querySelector(".nav-pill");
  const indicator = document.querySelector(".nav-indicator");
  const links = [...document.querySelectorAll(".nav-link")];

  let active = links.find((l) => l.classList.contains("is-active")) || links[0];

  // Move the highlight behind a given link
  function moveTo(link) {
    const pillBox = pill.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    indicator.style.width = `${box.width}px`;
    indicator.style.transform = `translateX(${box.left - pillBox.left}px)`;
  }

  function setActive(link) {
    active.classList.remove("is-active");
    active.removeAttribute("aria-current");
    active = link;
    active.classList.add("is-active");
    active.setAttribute("aria-current", "page");
    moveTo(active);
  }

  links.forEach((link) => {
    link.addEventListener("click", () => setActive(link));
    link.addEventListener("mouseenter", () => moveTo(link));
    link.addEventListener("focus", () => moveTo(link));
    link.addEventListener("blur", () => moveTo(active));
  });
  pill.addEventListener("mouseleave", () => moveTo(active));

  // Highlight follows the section in view (if the sections exist on the page)
  const sections = links
    .map((l) => ({ link: l, el: document.querySelector(l.getAttribute("href")) }))
    .filter((s) => s.el);

  if (sections.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const match = sections.find((s) => s.el === entry.target);
            if (match && match.link !== active) setActive(match.link);
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach((s) => observer.observe(s.el));
  }

  // Position without animation on first paint, and again after fonts load / resize
  function place() {
    indicator.style.transition = "none";
    moveTo(active);
    indicator.offsetWidth; // force reflow
    indicator.style.transition = "";
  }

  place();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  window.addEventListener("resize", place);
})();