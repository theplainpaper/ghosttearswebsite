// Navbar
(() => {
  const pill = document.querySelector(".nav-pill");
  const indicator = document.querySelector(".nav-indicator");
  const links = [...document.querySelectorAll(".nav-link")];
  if (!pill || !indicator) return; // pages with only a back button (the waitlist)

  let active = links.find((l) => l.classList.contains("is-active")) || null; // none on pages like the waitlist

  // Move the highlight behind a given link
  function moveTo(link) {
    if (!link) {
      indicator.style.width = "0px"; // nothing highlighted
      return;
    }
    const pillBox = pill.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    indicator.style.width = `${box.width}px`;
    indicator.style.transform = `translateX(${box.left - pillBox.left}px)`;
  }

  function clearActive() {
    if (!active) return;
    active.classList.remove("is-active");
    active.removeAttribute("aria-current");
    active = null;
    moveTo(null);
  }

  function setActive(link) {
    if (active) {
      active.classList.remove("is-active");
      active.removeAttribute("aria-current");
    }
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
    .map((l) => {
      const href = l.getAttribute("href");
      return { link: l, el: href.startsWith("#") ? document.querySelector(href) : null };
    })
    .filter((s) => s.el);

  const heroEl = document.getElementById("hero");
  if (sections.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (entry.target === heroEl) return clearActive(); // top of the page: nothing highlighted
            const match = sections.find((s) => s.el === entry.target);
            if (match && match.link !== active) setActive(match.link);
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach((s) => observer.observe(s.el));
    if (heroEl) observer.observe(heroEl);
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
  const items = [...document.querySelectorAll(".sketch:not(.auto):not(.still)")].map((svg) => ({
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
    item.svg.classList.toggle("done", p >= 0.999); // lets finished drawings play their little loop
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

// FAQ: papers stacked on the right. As you scroll, the top one moves to the back.
(() => {
  const section = document.getElementById("faq");
  const scroller = document.getElementById("faq-scroll");
  const stack = document.getElementById("mail-stack");
  if (!section || !scroller || !stack) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // stays a plain list

  const cards = [...stack.querySelectorAll(".mail")];
  const n = cards.length;
  if (n < 2) return;
  const count = document.getElementById("faq-count");
  const tilt = [-2.2, 1.6, -1.2, 2, -1.8, 1.2, -1.6, 2.1, -0.9, 1.4];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  section.classList.add("faq-stack");
  scroller.style.setProperty("--n", n);

  // All the papers share one size: just tall enough for the longest answer
  function fit() {
    stack.style.height = "";
    let tallest = 0;
    cards.forEach((el) => {
      el.style.height = "auto";
      tallest = Math.max(tallest, el.offsetHeight);
      el.style.height = "";
    });
    stack.style.height = `${Math.ceil(tallest) + 8}px`;
  }
  fit();
  let lastF = -1;
  let lastTop = -1;

  // f runs from 0 (first paper on top) to n-1 (last paper on top)
  function render(f) {
    const m = Math.min(Math.floor(f), n - 1);
    const frac = m === n - 1 ? 0 : f - m;
    const w = stack.clientWidth;
    const h = stack.clientHeight;
    const top = frac < 0.5 ? m : Math.min(m + 1, n - 1);

    cards.forEach((el, i) => {
      let depth;
      if (i === m) depth = smooth(0.35, 1, frac) * (n - 1);   // heads to the back
      else if (i > m) depth = i - m - frac;                   // waiting behind
      else depth = n - m + i - frac;                          // already sent to the back

      const out = i === m ? Math.sin(Math.PI * frac) : 0;     // lifts out, then tucks behind
      const d = Math.min(depth, 4);
      const x = d * 10 - out * w * 0.28;
      const y = d * 14 - out * h * 0.45;
      const rot = tilt[i % tilt.length] - (i === m ? out * 9 : 0);
      const scale = 1 - d * 0.045;

      el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(${scale})`;
      el.style.opacity = depth < 3 ? 1 : clamp(4 - depth);
      el.style.boxShadow = out > 0.02 ? `${4 + out * 10}px ${5 + out * 14}px 0 rgba(17, 17, 17, 0.14)` : ""; // lifts off the pile
      el.style.zIndex = i === m && frac > 0 ? (frac < 0.5 ? 1000 : 0) : Math.floor((n - depth) * 10);

      const isTop = i === top;
      el.classList.toggle("is-top", isTop);
      if (top !== lastTop) el.querySelectorAll("a").forEach((a) => (a.tabIndex = isTop ? 0 : -1));
    });

    if (top !== lastTop) {
      lastTop = top;
      if (count) count.textContent = `${top + 1} / ${n}`;
    }
  }

  function update() {
    queued = false;
    const r = scroller.getBoundingClientRect();
    const range = r.height - window.innerHeight;
    const p = range > 0 ? clamp(-r.top / range) : 0;
    const f = Math.round(p * (n - 1) * 500) / 500;
    if (f === lastF) return;
    lastF = f;
    render(f);
  }

  let queued = false;
  function request() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", () => {
    fit();
    lastF = -1;
    request();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit(); lastF = -1; request(); });
  update();
})();

// Loader, hero entrance and the ghost's eyes
(() => {
  const root = document.documentElement;
  const hero = document.getElementById("hero");
  const loader = document.getElementById("loader");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heroIn = () => hero && hero.classList.add("hero-in");

  if (!loader || root.classList.contains("no-loader")) {
    if (loader) loader.remove();
    heroIn();
  } else {
    const MIN = 1900; // let the ghost finish drawing
    const start = performance.now();
    const pct = document.getElementById("loader-pct");
    const tick = () => {
      if (!pct || !loader.isConnected) return;
      const p = Math.min(100, Math.round(((performance.now() - start) / MIN) * 100));
      pct.textContent = p;
      if (p < 100) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const leave = () => {
      loader.classList.add("is-done");
      root.classList.remove("loading");
      try { sessionStorage.setItem("gt-loaded", "1"); } catch (e) {}
      heroIn();
      setTimeout(() => loader.remove(), 700);
    };
    const finish = () => setTimeout(leave, Math.max(0, MIN - (performance.now() - start)));
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
  }

  // The hero ghost's eyes follow the pointer
  const eyes = document.getElementById("hero-eyes");
  const ghost = document.getElementById("hero-ghost");
  if (eyes && ghost && !reduce) {
    window.addEventListener(
      "pointermove",
      (e) => {
        const box = ghost.getBoundingClientRect();
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height * 0.45);
        const dist = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dist / 250);
        eyes.style.transform = `translate(${(dx / dist) * 4 * k}px, ${(dy / dist) * 3 * k}px)`;
      },
      { passive: true }
    );
  }
})();

// Scope: the phone drifts slower than the text, and a tear falls as you scroll
(() => {
  const scope = document.getElementById("scope");
  if (!scope || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const art = scope.querySelector(".scope-art");
  const drops = [...scope.querySelectorAll(".tear-n")];
  const label = document.getElementById("tear-count");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let lastGone = -1;
  let queued = false;

  function update() {
    queued = false;
    const vh = window.innerHeight;
    const r = scope.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;

    const c = r.top + r.height / 2 - vh / 2;                 // how far the section is from centre
    art.style.translate = `0 ${clamp(-c * 0.08, -50, 50)}px`;

    const gone = Math.min(9, Math.floor(clamp((vh * 0.35 - r.top) / (r.height * 0.8)) * 10));
    if (gone !== lastGone) {
      lastGone = gone;
      drops.forEach((d, i) => d.classList.toggle("gone", i < gone));
      if (label) label.textContent = `${10 - gone} ${10 - gone === 1 ? "tear" : "tears"} left`;
    }
  }
  function request() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  update();
})();

// Pencil trail behind the cursor (mouse only): the pencil draws a graphite line that fades away
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(any-hover: hover) and (any-pointer: fine)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "trail";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const pts = [];          // recent pencil positions
  const LIFE = 1400;       // ms until a mark has faded
  const MAX = 240;
  const GAP = 160;         // pause longer than this (ms) = pencil lifted, so no line is drawn across
  let running = false;

  function size() {
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = window.innerWidth + "px";   // without this a high-DPI screen draws the canvas too big
    canvas.style.height = window.innerHeight + "px";
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }
  size();
  window.addEventListener("resize", size);

  function frame(now) {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    while (pts.length && now - pts[0].t > LIFE) pts.shift();

    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (b.lift) continue;
      const fade = 1 - (now - b.t) / LIFE;
      if (fade <= 0) continue;

      // main graphite line, thinner when the pencil moves fast
      ctx.strokeStyle = `rgba(40, 40, 44, ${0.8 * fade})`;
      ctx.lineWidth = b.w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // second, lighter scratch beside it so it looks like pencil grain, not a marker
      ctx.strokeStyle = `rgba(40, 40, 44, ${0.4 * fade})`;
      ctx.lineWidth = Math.max(0.6, b.w * 0.55);
      ctx.beginPath();
      ctx.moveTo(a.x + a.j, a.y - a.j * 0.6);
      ctx.lineTo(b.x + b.j, b.y - b.j * 0.6);
      ctx.stroke();
    }

    // keep going until every point has faded (a single point must not stop the loop,
    // because browsers send one pointer event per frame, so the second point never arrives in time)
    if (pts.length) requestAnimationFrame(frame);
    else running = false;
  }

  function addPoint(x, y, now) {
    const last = pts[pts.length - 1];
    let w = 2;
    let lift = true;
    if (last) {
      const dist = Math.hypot(x - last.x, y - last.y);
      if (dist < 2.5) return;                            // ignore tiny jitters
      lift = now - last.t > GAP;
      w = Math.max(1.6, Math.min(3.4, 4 - dist / 12));   // fast = thin, slow = thick
    }
    pts.push({
      x,
      y,
      t: now,
      w: w + (Math.random() - 0.5) * 0.4,
      j: (Math.random() - 0.5) * 2.6,                    // fixed wobble per point, so it doesn't flicker
      lift,
    });
    if (pts.length > MAX) pts.shift();
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      // browsers batch several mouse positions into one event; use them all for a smoother line
      const batch = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (batch.length ? batch : [e]).forEach((p) => addPoint(p.clientX, p.clientY, now));
      if (pts.length && !running) {
        running = true;
        requestAnimationFrame(frame);
      }
    },
    { passive: true }
  );
})();

// Hero tiles: they swap places, and now and then one drops out and a new letter rises in, like a game being played
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const art = document.querySelector(".hero-art");
  if (!art || !art.animate) return;
  const tiles = [...art.querySelectorAll(".tile")];
  if (tiles.length < 3) return;

  const slot = tiles.map((_, i) => i);   // which spot each tile is standing on
  let home = [];                          // centre of every spot
  const pool = "GHOSTEARLINPD";
  const rand = (n) => Math.floor(Math.random() * n);
  const tf = (o, extra = "") => `translate(${o.x}px, ${o.y}px) ${extra}`;
  const off = (i) => ({ x: home[slot[i]].x - home[i].x, y: home[slot[i]].y - home[i].y });

  function measure() {
    home = tiles.map((t) => ({ x: t.offsetLeft + t.offsetWidth / 2, y: t.offsetTop + t.offsetHeight / 2 }));
    tiles.forEach((t, i) => (t.style.transform = tf(off(i))));
  }
  measure();
  window.addEventListener("resize", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // one tile hops to its new spot (arc < 0 hops over the top, arc > 0 slips underneath)
  function hop(i, from, to, arc, tilt) {
    const el = tiles[i];
    el.style.zIndex = arc < 0 ? 2 : 1;
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + arc };
    el.style.transform = tf(to); // where it ends up; the animation below carries it there
    el.animate(
      [
        { transform: tf(from) },
        { transform: tf(mid, `rotate(${tilt}deg) scale(${arc < 0 ? 1.08 : 0.94})`), offset: 0.5 },
        { transform: tf(to) },
      ],
      { duration: 950, easing: "ease-in-out" }
    ).onfinish = () => (el.style.zIndex = "");
  }

  function swap() {
    const a = rand(tiles.length);
    let b = rand(tiles.length - 1);
    if (b >= a) b++;
    const fa = off(a), fb = off(b);
    [slot[a], slot[b]] = [slot[b], slot[a]];
    hop(a, fa, off(a), -36, 12);
    hop(b, fb, off(b), 14, -10);
  }

  // a tile falls out of play, then a new letter rises into its spot
  function drop() {
    const i = rand(tiles.length);
    const el = tiles[i];
    const cur = off(i);
    const out = el.animate(
      [
        { transform: tf(cur), opacity: 1 },
        { transform: tf({ x: cur.x + 14, y: cur.y + 150 }, "rotate(38deg)"), opacity: 0 },
      ],
      { duration: 650, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)", fill: "forwards" }
    );
    out.onfinish = () => {
      const shown = tiles.map((t) => t.textContent);
      const free = [...pool].filter((c) => !shown.includes(c));
      el.textContent = free[rand(free.length)];
      el.animate(
        [
          { transform: tf({ x: cur.x, y: cur.y + 46 }, "scale(0.6)"), opacity: 0 },
          { transform: tf(cur), opacity: 1 },
        ],
        { duration: 650, delay: 250, easing: "cubic-bezier(0.2, 1.4, 0.4, 1)", fill: "both" }
      );
      out.cancel();
    };
  }

  let visible = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(art);
  }
  let n = 0;
  function cycle() {
    if (document.hidden || !visible) return;
    n++;
    if (n % 3 === 0) drop();
    else swap();
  }
  setTimeout(() => setInterval(cycle, 3300), 2500);
})();

// Founding player card: tap to flip
document.querySelectorAll(".badge-card").forEach((card) => {
  card.addEventListener("click", () => {
    card.setAttribute("aria-pressed", card.classList.toggle("is-flipped"));
  });
});

// Ribbon: the strip slides as you scroll, and speeds up when you scroll fast
(() => {
  const track = document.getElementById("ribbon-track");
  if (!track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ribbon = track.closest(".ribbon");
  const group = track.querySelector(".ribbon-group");
  ribbon.classList.add("ribbon-live");

  let gw = 0;
  let x = 0;
  let vel = 0;
  let dir = 1;
  let lastY = 0;
  let lastT = 0;
  let raf = 0;
  let visible = false;

  // Repeat the text until the strip is wider than the screen
  function build() {
    track.querySelectorAll(".clone").forEach((g) => g.remove());
    gw = group.getBoundingClientRect().width;
    if (!gw) return;
    const copies = Math.ceil((window.innerWidth * 1.15) / gw) + 1;
    for (let i = 0; i < copies; i++) {
      const c = group.cloneNode(true);
      c.classList.add("clone");
      track.appendChild(c);
    }
  }

  function tick(now) {
    if (!visible) {
      raf = 0;
      return;
    }
    const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
    lastT = now;
    const y = window.scrollY;
    const speed = dt ? (y - lastY) / dt : 0;        // how fast the page is scrolling, px per second
    lastY = y;
    vel += (speed - vel) * Math.min(1, dt * 8);     // smoothed, so it eases in and out
    if (Math.abs(vel) > 20) dir = vel > 0 ? 1 : -1; // keeps drifting the way you last scrolled
    x += (26 * dir + vel * 0.35) * dt;
    const wrapped = ((x % gw) + gw) % gw;
    track.style.transform = `translate3d(${-wrapped}px, 0, 0)`;
    raf = requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible && !raf) {
        lastY = window.scrollY;
        lastT = 0;
        raf = requestAnimationFrame(tick);
      }
    }).observe(ribbon);
  }

  const rebuild = () => build();
  window.addEventListener("resize", rebuild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
  build();
})();