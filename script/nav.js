// Mobile menu: open, close, and get out of the way
(() => {
  const pill = document.querySelector(".nav-pill");
  const toggle = document.querySelector(".nav-toggle");
  if (!pill || !toggle) return;

  const setOpen = (open) => {
    pill.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  toggle.addEventListener("click", () => setOpen(!pill.classList.contains("is-open")));
  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !pill.classList.contains("is-open")) return;
    setOpen(false);
    toggle.focus();
  });
  pill.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !pill.contains(e.relatedTarget)) setOpen(false);
  });
  matchMedia("(max-width: 600px)").addEventListener("change", () => setOpen(false));
})();