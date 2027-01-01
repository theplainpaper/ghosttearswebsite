// Waitlist form: a stapled pad, one page per question, with a progress bar on top.
// Rubber stamps answer the last question, and the finished form is mailed as a postcard.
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

  const card = form;                                   // the top page of the pad
  const stackEl = document.getElementById("wl-stack");
  const scene = document.getElementById("wl-postcard");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // A small, soft "thump" for the stamps (sound + a tiny buzz on phones)
  let audio = null;
  function thump() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audio = audio || new Ctx();
        if (audio.state === "suspended") audio.resume();
        const t = audio.currentTime;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.32, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.19);
      }
    } catch (e) { /* no sound is fine */ }
    if (navigator.vibrate) navigator.vibrate(14);
  }
  // the page jolts a little when a stamp lands
  function jolt(el, delay = 0) {
    if (reduced || !el.animate) return;
    el.animate([{ translate: "0 0" }, { translate: "0 4px" }, { translate: "0 0" }], { duration: 170, delay });
  }

  const ghostEl = document.getElementById("progress-ghost");

  function setProgress(pct) {
    fill.style.width = `${pct}%`;
    if (ghostEl) ghostEl.style.left = `clamp(14px, ${pct}%, calc(100% - 14px))`;
    bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function show(i, focus = true) {
    index = i;
    steps.forEach((s, k) => (s.hidden = k !== i));
    count.textContent = `Page ${i + 1} of ${steps.length}`;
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

  // Turning a page: the top sheet swings away from the staple, the next one lands on the pad
  let turning = false;
  function turn(to) {
    if (turning || to === index) return;
    if (reduced || !card.animate) return show(to);
    turning = true;
    const fwd = to > index;
    const away = fwd ? "rotate(-7deg) translate(-34px, -44px)" : "rotate(6deg) translate(38px, -30px)";
    const from = fwd ? "rotate(4deg) translate(20px, 24px)" : "rotate(-4deg) translate(-20px, 24px)";
    const out = card.animate(
      [{ transform: "none", opacity: 1 }, { transform: away, opacity: 0 }],
      { duration: 300, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "forwards" }
    );
    out.onfinish = () => {
      show(to);
      card.animate(
        [{ transform: from, opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 340, easing: "cubic-bezier(0.2, 1.1, 0.4, 1)", fill: "both" }
      ).onfinish = () => (turning = false);
      out.cancel();
    };
  }

  back.addEventListener("click", () => {
    if (index > 0) turn(index - 1);
  });

  // Rubber stamps: pressing one stamps it down, leaves an ink mark and thumps
  const stampField = document.getElementById("stamp-field");
  if (stampField) {
    stampField.querySelectorAll(".stamp input").forEach((input) => {
      input.addEventListener("click", () => {
        const stamp = input.closest(".stamp");
        stampField.dataset.stamped = input.value.toLowerCase();
        stampField.querySelectorAll(".stamp").forEach((s) => s.classList.remove("is-pressing"));
        const imprint = stampField.querySelector(`.imprint-${input.value.toLowerCase()}`);
        imprint.classList.remove("pop");
        void stamp.offsetWidth; // restart the animation if the same stamp is pressed again
        stamp.classList.add("is-pressing");
        imprint.classList.add("pop");
        setTimeout(() => {
          thump();
          jolt(card);
        }, 190);
      });
    });
  }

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

  // The finished form turns into a postcard to "Ghosttears HQ": it gets a stamp and a postmark, then slides away
  // Write the person's answers onto the postcard (plain text only, so nothing typed can break the page)
  function fillPostcard(data) {
    const text = (id, value) => (document.getElementById(id).textContent = value);
    text("pc-name", data.name);
    text("pc-name2", data.name);
    text("pc-age", data.age ? `, ${data.age}` : "");
    text("pc-email", data.email);
    const played = document.getElementById("pc-played");
    played.hidden = !data.played_before;
    if (data.played_before) played.textContent = data.played_before === "Yes" ? "P.S. I\u2019ve played before." : "P.S. I haven\u2019t played before.";
    text("pm-date", new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase());
  }

  async function mail(data) {
    if (reduced || !scene.animate) return;
    const pc = document.getElementById("pc-card");
    const stamp = scene.querySelector(".pc-stamp");
    const mark = scene.querySelector(".pc-postmark");

    setProgress(100);
    document.querySelector(".wl-sub").hidden = true;
    stackEl.hidden = true;
    scene.hidden = false;
    stamp.style.opacity = 0;
    mark.style.opacity = 0;

    const base = "rotate(-1.5deg)";
    await pc.animate(
      [{ transform: "translateY(34px) rotate(-4deg) scale(0.94)", opacity: 0 }, { transform: base, opacity: 1 }],
      { duration: 480, easing: "cubic-bezier(0.2, 1.15, 0.4, 1)", fill: "forwards" }
    ).finished;

    await wait(450);
    stamp.animate(
      [{ opacity: 0, transform: "scale(2.4) rotate(16deg)" }, { opacity: 1, transform: "scale(1) rotate(-4deg)" }],
      { duration: 240, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "forwards" }
    );
    await wait(210);
    thump();
    jolt(pc);

    await wait(550);
    mark.animate(
      [{ opacity: 0, transform: "scale(1.7) rotate(-30deg)" }, { opacity: 0.88, transform: "scale(1) rotate(-10deg)" }],
      { duration: 260, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "forwards" }
    );
    await wait(230);
    thump();
    jolt(pc);

    await wait(900);
    await pc.animate(
      [{ transform: base }, { transform: "translateX(115vw) rotate(14deg)" }],
      { duration: 760, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)", fill: "forwards" }
    ).finished;
    scene.hidden = true;
  }

  function finish(name) {
    setProgress(100);
    form.hidden = true;
    stackEl.hidden = true;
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

  // After sending: bring the postcard back so it can be read (it stays stamped and postmarked)
  const readBtn = document.getElementById("wl-read");
  if (readBtn) {
    let open = false;
    const pcEl = document.getElementById("pc-card");
    const slide = (to) =>
      !reduced && pcEl.animate
        ? pcEl.animate(to, { duration: 520, easing: "cubic-bezier(0.2, 1, 0.4, 1)", fill: "forwards" }).finished
        : Promise.resolve();
    readBtn.addEventListener("click", async () => {
      open = !open;
      readBtn.setAttribute("aria-expanded", String(open));
      readBtn.textContent = open ? "Hide postcard" : "Read your postcard";
      if (open) {
        scene.hidden = false;
        scene.setAttribute("aria-hidden", "false");
        const stamp = scene.querySelector(".pc-stamp");
        const mark = scene.querySelector(".pc-postmark");
        stamp.style.opacity = 1; stamp.style.transform = "rotate(-4deg)";   // already stamped
        mark.style.opacity = 0.88; mark.style.transform = "rotate(-10deg)"; // and postmarked
        await slide([{ transform: "translateX(115vw) rotate(14deg)" }, { transform: "rotate(-1.5deg)" }]);
        scene.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: scene.offsetHeight > window.innerHeight * 0.7 ? "start" : "center" });
      } else {
        await slide([{ transform: "rotate(-1.5deg)" }, { transform: "translateX(115vw) rotate(14deg)" }]);
        scene.hidden = true;
        scene.setAttribute("aria-hidden", "true");
      }
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const error = validate(index);
    if (error) return showError(index, error);

    if (index < steps.length - 1) return turn(index + 1);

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
    fillPostcard(data);
    if (data._gotcha) return finish(data.name); // a bot filled the trap field; pretend it worked

    next.disabled = true;
    next.textContent = "Sending...";
    note.textContent = "";

    if (!FORMSPREE_URL) {
      console.info("Waitlist (not sent, no Formspree URL yet):", data);
      await mail(data);
      return finish(data.name);
    }

    try {
      const res = await fetch(FORMSPREE_URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(`Formspree said ${res.status}`);
      await mail(data);
      finish(data.name);
    } catch (err) {
      console.error(err);
      note.textContent = "Something went wrong. Please try again.";
      next.disabled = false;
      next.textContent = "Submit";
    }
  });

  // When the on-screen keyboard shrinks the view, keep Back / Next in sight
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (!form.contains(document.activeElement) || !document.activeElement.matches("input")) return;
      form.querySelector(".wl-actions").scrollIntoView({ block: "nearest" });
    });
  }

  show(0, false);
})();