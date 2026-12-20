// Waitlist form: one question at a time, with a progress bar on top
(() => {
  // Paste your Formspree address here, e.g. "https://formspree.io/f/xxxxxxxx"
  // While this is empty the form works, but nothing is saved.
  const FORMSPREE_URL = "";

  const form = document.getElementById("wl-form");
  if (!form) return;

  const steps = [...form.querySelectorAll(".step")];
  const bar = document.querySelector(".progress");
  const fill = document.querySelector(".progress-fill");
  const count = document.getElementById("wl-count");
  const back = document.getElementById("wl-back");
  const next = document.getElementById("wl-next");
  const note = document.getElementById("wl-note");
  const done = document.getElementById("wl-done");
  const devNote = document.getElementById("wl-dev");
  let index = 0;

  const ghostEl = document.getElementById("progress-ghost");

  function setProgress(pct) {
    fill.style.width = `${pct}%`;
    if (ghostEl) ghostEl.style.left = `clamp(14px, ${pct}%, calc(100% - 14px))`;
    bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function show(i, focus = true) {
    index = i;
    steps.forEach((s, k) => (s.hidden = k !== i));
    count.textContent = `Step ${i + 1} of ${steps.length}`;
    back.hidden = i === 0;
    next.textContent = i === steps.length - 1 ? "Submit" : "Next";
    note.textContent = "";
    setProgress(Math.max(4, (i / steps.length) * 100));
    if (focus) {
      const field = steps[i].querySelector("input");
      if (field) field.focus();
    }
  }

  // Returns an error message, or "" when the step is fine
  function validate(i) {
    const step = steps[i];
    const field = step.querySelector("input");
    if (i === 0) {
      if (!field.value.trim()) return "Please tell us your name.";
    } else if (i === 1) {
      if (!field.value.trim()) return "Please enter your email address.";
      if (!field.checkValidity()) return "That email address doesn't look right.";
    } else if (i === 2) {
      const age = Number(field.value);
      if (!field.value.trim()) return "Please enter your age.";
      if (!Number.isInteger(age) || age < 1 || age > 120) return "Please enter a whole number between 1 and 120.";
    }
    return "";
  }

  function showError(i, message) {
    const step = steps[i];
    step.querySelector(".step-error").textContent = message;
    const field = step.querySelector("input");
    if (field.type !== "radio") field.setAttribute("aria-invalid", message ? "true" : "false");
    if (message) field.focus();
  }

  // Clear an error as soon as the person edits the field
  steps.forEach((step, i) => {
    step.addEventListener("input", () => showError(i, ""));
  });

  back.addEventListener("click", () => {
    if (index > 0) show(index - 1);
  });

  // Paper bits and tears rain down
  function confetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#cfe3f5", "#e5dfa9", "#f4cdc7", "#fffdf7", "#70402d"];
    const wrap = document.createElement("div");
    wrap.className = "confetti";
    wrap.setAttribute("aria-hidden", "true");
    for (let k = 0; k < 36; k++) {
      const bit = document.createElement("i");
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.width = `${6 + Math.random() * 6}px`;
      bit.style.height = `${10 + Math.random() * 8}px`;
      bit.style.background = colors[k % colors.length];
      bit.style.setProperty("--dx", `${(Math.random() - 0.5) * 160}px`);
      bit.style.setProperty("--r", `${(Math.random() - 0.5) * 900}deg`);
      bit.style.setProperty("--dur", `${2 + Math.random() * 1.4}s`);
      bit.style.setProperty("--dl", `${Math.random() * 0.6}s`);
      wrap.appendChild(bit);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 4800);
  }

  function finish(name) {
    setProgress(100);
    form.hidden = true;
    document.querySelector(".wl-sub").hidden = true;
    document.getElementById("wl-done-name").textContent = name;
    if (!FORMSPREE_URL) devNote.hidden = false;
    done.hidden = false;
    confetti();

    // Stagger the thank-you drawing so it traces one stroke after another
    const art = done.querySelector(".sketch");
    const strokes = [...art.querySelectorAll(".draw")];
    strokes.forEach((el, k) => el.style.setProperty("--t", `${k * 0.18}s`));
    art.style.setProperty("--tf", `${strokes.length * 0.18 + 0.3}s`);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const error = validate(index);
    if (error) return showError(index, error);

    if (index < steps.length - 1) return show(index + 1);

    // Last step: check everything once more before sending
    for (let k = 0; k < steps.length - 1; k++) {
      const message = validate(k);
      if (message) {
        show(k);
        return showError(k, message);
      }
    }

    const data = Object.fromEntries(new FormData(form).entries());
    data.name = data.name.trim();
    data.email = data.email.trim();
    if (data._gotcha) return finish(data.name); // a bot filled the trap field; pretend it worked

    next.disabled = true;
    next.textContent = "Sending...";
    note.textContent = "";

    if (!FORMSPREE_URL) {
      console.info("Waitlist (not sent, no Formspree URL yet):", data);
      return finish(data.name);
    }

    try {
      const res = await fetch(FORMSPREE_URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(`Formspree said ${res.status}`);
      finish(data.name);
    } catch (err) {
      console.error(err);
      note.textContent = "Something went wrong. Please try again.";
      next.disabled = false;
      next.textContent = "Submit";
    }
  });

  show(0, false);
})();