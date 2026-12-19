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

// Sketchbook: drawings trace themselves as you scroll, text fades in
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ----- Text reveal -----
  const reveals = [...document.querySelectorAll(".reveal")];
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  // ----- Scroll drawing -----
  const items = [...document.querySelectorAll(".sketch")].map((svg) => ({
    svg,
    strokes: [...svg.querySelectorAll(".draw")],
    fills: [...svg.querySelectorAll(".fill, .lbl")],
    last: -1,
  }));
  if (!items.length) return;

  // p goes 0 -> 1. Strokes are drawn one after another, then colour fades in.
  function render(item, p) {
    if (p === item.last) return;
    item.last = p;
    const n = item.strokes.length;
    item.strokes.forEach((el, i) => {
      const local = clamp((p / 0.85) * n - i);
      el.style.strokeDashoffset = 1 - local;
      el.style.strokeOpacity = local > 0 ? 1 : 0;
    });
    const f = clamp((p - 0.8) / 0.2);
    item.fills.forEach((el) => (el.style.fillOpacity = f));
  }

  let queued = false;
  function update() {
    queued = false;
    const vh = window.innerHeight;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    items.forEach((item) => {
      if (reduce) return render(item, 1);
      const r = item.svg.getBoundingClientRect();
      if (r.top > vh) return render(item, 0);      // not reached yet
      if (r.bottom < 0) return render(item, 1);    // already scrolled past
      // starts when the top is 90% down the screen, done about half a screen later
      let p = clamp((vh * 0.9 - r.top) / (vh * 0.5));
      if (atBottom) p = 1;                         // last drawing never gets stuck half drawn
      render(item, Math.round(p * 500) / 500);
    });
  }
  function request() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(request);
  update();
})();

// Waitlist form (placeholder until it is connected to Formspree)
(() => {
  const form = document.getElementById("waitlist-form");
  const note = document.getElementById("form-note");
  if (!form || !note) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = form.elements.email;
    if (!email.value || !email.checkValidity()) {
      note.textContent = "Please enter a valid email address.";
      email.focus();
      return;
    }
    // TODO: send to Formspree here
    note.textContent = "Form not connected yet. Formspree is the next step.";
  });
})();
