// =========================================================
// Ghosttears Enhanced Motion Engine (zero external deps)
// - Smoothed render scroll (no native scroll hijacking)
// - Boiling-line #pencil filter (~4.7 fps)
// - Loader -> Hero FLIP morph
// - Firewatch-style multi-plane hero parallax + pointer depth
// - Hero G-H-O-S-T tile -> #scariest scroll-scrubbed teleport
// - Word-by-word scroll-scrubbed copy + marker highlighter
// - Smooth SVG stroke drawing & continuous tear drops
// - 3D card tilt + hover replay + magnetic buttons
// - Silk-smooth FAQ deck + clickable chapter dots
// - Velocity-skewed ribbon & circular logo scroll-progress ring
// =========================================================

const GT = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(any-hover: hover) and (any-pointer: fine)").matches;

  // Shared smoothed scroll state (reads native window.scrollY so scrollbars,
  // trackpads, keyboard navigation, and touch all behave 100% natively).
  let targetY = window.scrollY;
  let smoothY = window.scrollY;
  let velocity = 0; // smoothed px/sec
  let lastFrameY = window.scrollY;
  let lastT = 0;
  let rafId = 0;
  let mouseX = 0; // normalized -1 .. 1
  let mouseY = 0;
  let smoothMX = 0;
  let smoothMY = 0;
  let keepAliveCount = 0;
  const listeners = new Set();

  function getDelta() {
    return window.scrollY - smoothY;
  }

  function smoothedRectTop(el) {
    return el.getBoundingClientRect().top + (window.scrollY - smoothY);
  }

  function tick(now) {
    const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
    lastT = now;

    targetY = window.scrollY;
    if (reduce) {
      smoothY = targetY;
      velocity = 0;
      smoothMX = mouseX;
      smoothMY = mouseY;
    } else {
      const k = 1 - Math.exp(-9.5 * dt);
      smoothY += (targetY - smoothY) * k;
      if (Math.abs(targetY - smoothY) < 0.15) smoothY = targetY;

      const rawVel = dt > 0 ? (smoothY - lastFrameY) / dt : 0;
      velocity += (rawVel - velocity) * Math.min(1, dt * 10);
      if (Math.abs(velocity) < 1) velocity = 0;
      lastFrameY = smoothY;

      const mk = 1 - Math.exp(-7 * dt);
      smoothMX += (mouseX - smoothMX) * mk;
      smoothMY += (mouseY - smoothMY) * mk;
    }

    const ctx = {
      y: smoothY,
      nativeY: targetY,
      delta: targetY - smoothY,
      vel: velocity,
      mx: smoothMX,
      my: smoothMY,
      dt,
      now,
      vh: window.innerHeight,
      vw: window.innerWidth,
      maxScroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
    };

    listeners.forEach((fn) => fn(ctx));

    const moving =
      Math.abs(targetY - smoothY) > 0.15 ||
      Math.abs(velocity) > 1 ||
      Math.abs(mouseX - smoothMX) > 0.002 ||
      Math.abs(mouseY - smoothMY) > 0.002 ||
      keepAliveCount > 0;

    if (moving) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
      lastT = 0;
    }
  }

  function wake() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function onTick(fn) {
    listeners.add(fn);
    wake();
  }

  function setKeepAlive(active) {
    keepAliveCount = Math.max(0, keepAliveCount + (active ? 1 : -1));
    if (keepAliveCount > 0) wake();
  }

  // Smooth anchor scrolling (replaces CSS scroll-behavior: smooth)
  let anchorAnim = 0;
  function scrollToY(destY, duration = 850) {
    const end = clamp(destY, 0, Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    if (reduce) return window.scrollTo(0, end);
    if (anchorAnim) cancelAnimationFrame(anchorAnim);
    const start = window.scrollY;
    const dist = end - start;
    if (Math.abs(dist) < 2) return;
    const t0 = performance.now();
    const step = (now) => {
      const p = clamp((now - t0) / duration);
      window.scrollTo(0, start + dist * easeOutExpo(p));
      if (p < 1) anchorAnim = requestAnimationFrame(step);
      else anchorAnim = 0;
    };
    anchorAnim = requestAnimationFrame(step);
  }
  const cancelAnchor = () => {
    if (anchorAnim) {
      cancelAnimationFrame(anchorAnim);
      anchorAnim = 0;
    }
  };
  window.addEventListener("wheel", cancelAnchor, { passive: true });
  window.addEventListener("touchstart", cancelAnchor, { passive: true });
  window.addEventListener("keydown", cancelAnchor, { passive: true });

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const href = a.getAttribute("href");
    if (!href || href === "#") return;
    if (href === "#top") {
      e.preventDefault();
      scrollToY(0, 820);
      return;
    }
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - 40;
    scrollToY(top, 900);
  });

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake, { passive: true });
  if (finePointer && !reduce) {
    window.addEventListener(
      "pointermove",
      (e) => {
        mouseX = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
        mouseY = (e.clientY / (window.innerHeight || 1)) * 2 - 1;
        wake();
      },
      { passive: true }
    );
  }

  return { clamp, lerp, smoothstep, reduce, finePointer, onTick, wake, setKeepAlive, getDelta, smoothedRectTop, scrollToY };
})();

// ---------- Boiling-line hand-drawn pencil animation (~4.7 fps) ----------
(() => {
  if (GT.reduce) return;
  const noise = document.getElementById("pencil-noise");
  if (!noise) return;
  const seeds = [4, 7, 11, 17, 23];
  let idx = 0;
  setInterval(() => {
    if (document.hidden) return;
    idx = (idx + 1) % seeds.length;
    noise.setAttribute("seed", String(seeds[idx]));
  }, 210);
})();

// ---------- Navbar + Logo circular scroll-progress ring ----------
(() => {
  const pill = document.querySelector(".nav-pill");
  const indicator = document.querySelector(".nav-indicator");
  const links = [...document.querySelectorAll(".nav-link")];
  const scrollRing = document.getElementById("scroll-ring");
  const logoEyes = document.getElementById("logo-eyes");

  if (scrollRing || logoEyes) {
    GT.onTick(({ y, maxScroll, vel }) => {
      if (scrollRing) {
        const p = maxScroll > 0 ? GT.clamp(y / maxScroll) : 0;
        scrollRing.style.strokeDashoffset = (1 - p).toFixed(4);
      }
      if (logoEyes && !GT.reduce) {
        const peekY = GT.clamp(vel / 900, -1, 1) * 5;
        logoEyes.style.transform = `translateY(${peekY.toFixed(2)}px)`;
      }
    });
  }

  if (!pill || !indicator) return;

  let active = links.find((l) => l.classList.contains("is-active")) || null;

  function moveTo(link) {
    if (!link) {
      indicator.style.width = "0px";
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

  const sections = links
    .map((l) => {
      const href = l.getAttribute("href");
      return { link: l, el: href && href.startsWith("#") ? document.querySelector(href) : null };
    })
    .filter((s) => s.el);

  const heroEl = document.getElementById("hero");
  if (sections.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (entry.target === heroEl) return clearActive();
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

  function place() {
    indicator.style.transition = "none";
    moveTo(active);
    indicator.offsetWidth;
    indicator.style.transition = "";
  }

  place();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  window.addEventListener("resize", place);
})();

// ---------- Magnetic buttons (.magnetic) ----------
(() => {
  if (GT.reduce || !GT.finePointer) return;
  document.querySelectorAll(".magnetic").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty("--mx", `${(GT.clamp(dx, -1, 1) * 5.5).toFixed(2)}px`);
      el.style.setProperty("--my", `${(GT.clamp(dy, -1, 1) * 4.5).toFixed(2)}px`);
    });
    el.addEventListener("pointerleave", () => {
      el.style.setProperty("--mx", "0px");
      el.style.setProperty("--my", "0px");
    });
  });
})();

// ---------- Word-by-word scroll-scrubbed copy + marker highlighter ----------
(() => {
  const blocks = [...document.querySelectorAll("[data-scrub-words]")];
  const marks = [...document.querySelectorAll(".mark")].filter((m) => !m.closest(".wl-title"));

  // Split plain text nodes inside [data-scrub-words] into <span class="sw">
  const wordGroups = [];
  if (!GT.reduce) {
    blocks.forEach((el) => {
      const spans = [];
      const walk = (node) => {
        if (node.nodeType === 3) {
          const parts = node.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              const s = document.createElement("span");
              s.className = "sw";
              s.textContent = part;
              frag.appendChild(s);
              spans.push(s);
            }
          });
          node.parentNode.replaceChild(frag, node);
        } else if (node.nodeType === 1 && node.tagName !== "SCRIPT") {
          [...node.childNodes].forEach(walk);
        }
      };
      walk(el);
      if (spans.length) wordGroups.push({ el, spans });
    });

    marks.forEach((m) => m.setAttribute("data-mark-scrub", "1"));
  }

  if (!wordGroups.length && !marks.length) return;

  GT.onTick(({ vh }) => {
    wordGroups.forEach(({ el, spans }) => {
      const top = GT.smoothedRectTop(el);
      const start = vh * 0.94;
      const end = vh * 0.48;
      const p = GT.clamp((start - top) / (start - end));
      const n = spans.length;
      spans.forEach((sp, i) => {
        const local = GT.clamp(p * (n + 2) - i * 0.95);
        sp.style.opacity = (0.22 + local * 0.78).toFixed(3);
      });
    });

    marks.forEach((m) => {
      const top = GT.smoothedRectTop(m);
      const p = GT.clamp((vh * 0.9 - top) / (vh * 0.42));
      m.style.setProperty("--mark-p", `${(p * 100).toFixed(1)}%`);
    });
  });
})();

// ---------- Loader (FLIP morph into #hero-ghost) & Hero eye tracking ----------
(() => {
  const root = document.documentElement;
  const hero = document.getElementById("hero");
  const heroGhost = document.getElementById("hero-ghost");
  const loader = document.getElementById("loader");
  const heroIn = () => hero && hero.classList.add("hero-in");

  if (!loader || root.classList.contains("no-loader")) {
    if (loader) loader.remove();
    heroIn();
  } else {
    const MIN = 1650;
    const start = performance.now();
    const pct = document.getElementById("loader-pct");
    const tickPct = () => {
      if (!pct || !loader.isConnected) return;
      const p = Math.min(100, Math.round(((performance.now() - start) / MIN) * 100));
      pct.textContent = p;
      if (p < 100) requestAnimationFrame(tickPct);
    };
    requestAnimationFrame(tickPct);

    const leave = () => {
      const lGhost = loader.querySelector(".sketch");
      if (lGhost && heroGhost && !GT.reduce && lGhost.animate) {
        // Measure destination ghost before revealing hero
        root.classList.remove("loading");
        heroGhost.classList.add("hero-ghost-hiding");
        const from = lGhost.getBoundingClientRect();
        const to = heroGhost.getBoundingClientRect();
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        const scale = to.width / (from.width || 1);

        loader.classList.add("is-leaving");
        try { sessionStorage.setItem("gt-loaded", "1"); } catch (e) {}
        heroIn();

        const morph = lGhost.animate(
          [
            { transform: "translate3d(0,0,0) scale(1)" },
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})` },
          ],
          { duration: 680, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
        );
        morph.onfinish = () => {
          heroGhost.classList.remove("hero-ghost-hiding");
          loader.classList.add("is-done");
          setTimeout(() => loader.remove(), 400);
        };
      } else {
        loader.classList.add("is-done");
        root.classList.remove("loading");
        try { sessionStorage.setItem("gt-loaded", "1"); } catch (e) {}
        heroIn();
        setTimeout(() => loader.remove(), 650);
      }
    };
    const finish = () => setTimeout(leave, Math.max(0, MIN - (performance.now() - start)));
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
  }

  // The hero ghost's eyes follow the pointer
  const eyes = document.getElementById("hero-eyes");
  if (eyes && heroGhost && !GT.reduce) {
    window.addEventListener(
      "pointermove",
      (e) => {
        const box = heroGhost.getBoundingClientRect();
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height * 0.45);
        const dist = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dist / 240);
        eyes.style.transform = `translate(${((dx / dist) * 5 * k).toFixed(2)}px, ${((dy / dist) * 3.5 * k).toFixed(2)}px)`;
      },
      { passive: true }
    );
  }
})();

// ---------- Firewatch-style multi-plane hero parallax + ambient motes ----------
(() => {
  const hero = document.getElementById("hero");
  if (!hero) return;

  // Ambient dust/ink motes
  const motesWrap = document.getElementById("hero-motes");
  if (motesWrap && !GT.reduce) {
    for (let i = 0; i < 14; i++) {
      const m = document.createElement("span");
      m.className = "hero-mote";
      m.style.left = `${6 + Math.random() * 88}%`;
      m.style.top = `${8 + Math.random() * 76}%`;
      const s = 3 + Math.random() * 4;
      m.style.width = `${s}px`;
      m.style.height = `${s}px`;
      m.style.setProperty("--dur", `${10 + Math.random() * 12}s`);
      m.style.setProperty("--dl", `${-Math.random() * 10}s`);
      m.style.setProperty("--dx", `${(Math.random() - 0.5) * 44}px`);
      m.style.setProperty("--dy", `${-18 - Math.random() * 34}px`);
      motesWrap.appendChild(m);
    }
  }

  if (GT.reduce) return;

  const layers = [...hero.querySelectorAll(".hero-layer[data-depth]")];
  const heroInner = hero.querySelector(".hero-inner");
  const heroArt = hero.querySelector(".hero-art");
  const heroTitle = hero.querySelector(".hero-title");
  const heroTag = hero.querySelector(".hero-tag");
  const scrollCue = hero.querySelector(".hero-scroll-cue");

  GT.onTick(({ y, mx, my, vh }) => {
    const heroH = hero.offsetHeight || vh;
    if (y > heroH * 1.45) return; // skip work once well past hero

    const p = GT.clamp(y / heroH);

    // Background hills & far word planes move at staggered speeds (Firewatch feel)
    layers.forEach((el) => {
      const d = Number(el.dataset.depth) || 0;
      const m = Number(el.dataset.mouse) || 0;
      const ty = y * (1 - d) * 0.42;
      const tx = -mx * m;
      const myOff = -my * m * 0.55;
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${(ty + myOff).toFixed(2)}px, 0)`;
    });

    // Foreground hero composition gently lifts and softens as paper sweeps over it
    if (heroInner) {
      const fade = 1 - GT.smoothstep(0.32, 0.96, p);
      heroInner.style.transform = `translate3d(0, ${(y * 0.22).toFixed(2)}px, 0) scale(${(1 - p * 0.05).toFixed(4)})`;
      heroInner.style.opacity = fade.toFixed(3);
    }
    if (heroArt) {
      heroArt.style.transform = `translate3d(${(mx * 10).toFixed(2)}px, ${(my * 7).toFixed(2)}px, 0)`;
    }
    if (heroTitle) {
      heroTitle.style.transform = `translate3d(${(mx * 5).toFixed(2)}px, ${(my * 3).toFixed(2)}px, 0)`;
    }
    if (heroTag) {
      heroTag.style.transform = `translate3d(${(mx * 3).toFixed(2)}px, ${(my * 2).toFixed(2)}px, 0)`;
    }
    if (scrollCue) {
      scrollCue.style.opacity = (Math.max(0, 0.72 - p * 3.6)).toFixed(3);
    }
  });
})();

// ---------- Hero tiles: gentle position swaps + scroll-scrubbed teleport to #scariest ----------
(() => {
  if (GT.reduce) return;
  const art = document.querySelector(".hero-art");
  const beatTilesWrap = document.querySelector("#scariest .beat-tiles");
  if (!art) return;

  const srcTiles = [...art.querySelectorAll(".tile[data-slot]")];
  const dstTiles = beatTilesWrap ? [...beatTilesWrap.querySelectorAll(".btile[data-slot]")] : [];
  if (srcTiles.length < 5) return;

  // Idle position swap between hero tiles (keeps letters G-H-O-S-T intact so teleport always matches!)
  const slot = srcTiles.map((_, i) => i);
  let home = [];
  let inBridge = false;
  let visible = true;
  const rand = (n) => Math.floor(Math.random() * n);
  const tf = (o, extra = "") => `translate(${o.x}px, ${o.y}px) ${extra}`;
  const off = (i) => ({ x: home[slot[i]].x - home[i].x, y: home[slot[i]].y - home[i].y });

  function measureHome() {
    home = srcTiles.map((t) => ({ x: t.offsetLeft + t.offsetWidth / 2, y: t.offsetTop + t.offsetHeight / 2 }));
    srcTiles.forEach((t, i) => (t.style.transform = tf(off(i))));
  }
  measureHome();
  window.addEventListener("resize", measureHome);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHome);

  function hop(i, from, to, arc, tilt) {
    const el = srcTiles[i];
    el.style.zIndex = arc < 0 ? 2 : 1;
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + arc };
    el.style.transform = tf(to);
    el.animate(
      [
        { transform: tf(from) },
        { transform: tf(mid, `rotate(${tilt}deg) scale(${arc < 0 ? 1.1 : 0.92})`), offset: 0.48 },
        { transform: tf(to) },
      ],
      { duration: 920, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    ).onfinish = () => (el.style.zIndex = "");
  }

  function swap() {
    if (document.hidden || !visible || inBridge || window.scrollY > 40) return;
    const a = rand(srcTiles.length);
    let b = rand(srcTiles.length - 1);
    if (b >= a) b++;
    const fa = off(a), fb = off(b);
    [slot[a], slot[b]] = [slot[b], slot[a]];
    hop(a, fa, off(a), -36, 12);
    hop(b, fb, off(b), 14, -10);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(art);
  }
  setTimeout(() => setInterval(swap, 3400), 2600);

  // Scroll-scrubbed teleport bridge (nvg8.io signature move)
  if (dstTiles.length !== srcTiles.length || !beatTilesWrap) return;

  const bridgeLayer = document.createElement("div");
  bridgeLayer.className = "bridge-layer";
  bridgeLayer.setAttribute("aria-hidden", "true");
  document.body.appendChild(bridgeLayer);

  const colors = srcTiles.map((t) => getComputedStyle(t).backgroundColor);
  const dstColors = dstTiles.map((t) => getComputedStyle(t).backgroundColor);
  const baseRots = [-10, 8, 6, -7, 12];
  const dstRots = [0, -3, 2, -2, 4];

  const clones = srcTiles.map((t, i) => {
    const c = document.createElement("span");
    c.className = "bridge-tile";
    c.textContent = t.textContent;
    c.style.background = colors[i];
    if (i === 4) c.style.color = "var(--ink)";
    bridgeLayer.appendChild(c);
    return c;
  });

  // Store each tile's document-relative start rect when resting near top
  let lastMode = "hero"; // "hero" | "bridge" | "landed"

  function setMode(mode) {
    if (mode === lastMode) return;
    lastMode = mode;
    inBridge = mode !== "hero";
    srcTiles.forEach((t) => t.classList.toggle("is-bridged", mode !== "hero"));
    dstTiles.forEach((t) => t.classList.toggle("is-bridged", mode !== "landed"));
    beatTilesWrap.classList.toggle("has-landed", mode === "landed");
    if (mode !== "bridge") {
      clones.forEach((c) => (c.style.opacity = "0"));
    }
  }

  GT.onTick(({ y, vh }) => {
    const dstTop = GT.smoothedRectTop(beatTilesWrap);
    const startY = 36;
    const endDist = vh * 0.56;
    // How far past scroll start toward destination resting around 56% viewport height
    const totalScrollToLand = dstTop + y - endDist;
    if (totalScrollToLand <= startY + 20) return setMode("landed");

    const p = GT.clamp((y - startY) / (totalScrollToLand - startY));

    if (p <= 0.001) {
      setMode("hero");
      return;
    }
    if (p >= 0.999) {
      setMode("landed");
      return;
    }

    setMode("bridge");

    srcTiles.forEach((src, i) => {
      const dst = dstTiles[i];
      const sr = src.getBoundingClientRect();
      const dr = dst.getBoundingClientRect();
      const clone = clones[i];

      // Slight stagger so tiles cascade down like dealt cards
      const stagger = i * 0.055;
      const local = GT.clamp((p - stagger) / (1 - stagger * 0.9));
      const e = local < 0.5
        ? 4 * local * local * local
        : 1 - Math.pow(-2 * local + 2, 3) / 2;

      const sW = sr.width || 42;
      const sH = sr.height || 46;
      const dW = dr.width || 48;
      const dH = dr.height || 54;
      const cx0 = sr.left + sW / 2;
      const cy0 = sr.top + sH / 2 + (window.scrollY - y);
      const cx1 = dr.left + dW / 2;
      const cy1 = dr.top + dH / 2 + (window.scrollY - y);

      // Parabolic outward arc during mid-flight
      const arc = Math.sin(e * Math.PI);
      const arcX = (i - 2) * 34 * arc;
      const arcY = -28 * arc;

      const w = GT.lerp(sW, dW, e);
      const h = GT.lerp(sH, dH, e);
      const x = GT.lerp(cx0, cx1, e) + arcX - w / 2;
      const yy = GT.lerp(cy0, cy1, e) + arcY - h / 2;
      const rot = GT.lerp(baseRots[i], dstRots[i], e) + arc * (i % 2 === 0 ? -18 : 18);
      const scale = 1 + arc * 0.16;

      clone.style.width = `${w.toFixed(1)}px`;
      clone.style.height = `${h.toFixed(1)}px`;
      clone.style.fontSize = `${GT.lerp(1.2, 1.5, e).toFixed(3)}rem`;
      clone.style.transform = `translate3d(${x.toFixed(2)}px, ${yy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      clone.style.opacity = "1";

      // Last tile "T" shifts into scary red as it lands
      if (i === 4) {
        if (e > 0.55) {
          clone.style.background = dstColors[i];
          clone.style.borderColor = "var(--red)";
          clone.style.color = "var(--red)";
        } else {
          clone.style.background = colors[i];
          clone.style.borderColor = "var(--ink)";
          clone.style.color = "var(--ink)";
        }
      } else {
        clone.style.background = e > 0.7 ? dstColors[i] : colors[i];
      }
    });
  });
})();

// ---------- Text reveals (.reveal) ----------
(() => {
  const reveals = [...document.querySelectorAll(".reveal")];
  if ("IntersectionObserver" in window && !GT.reduce) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -6% 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }
})();

// ---------- Scroll drawing (.sketch) ----------
(() => {
  const items = [...document.querySelectorAll(".sketch:not(.auto):not(.still)")].map((svg) => ({
    svg,
    strokes: [...svg.querySelectorAll(".draw")],
    fills: [...svg.querySelectorAll(".fill, .lbl")],
    last: -1,
  }));
  if (!items.length) return;

  function render(item, p) {
    if (p === item.last) return;
    item.last = p;
    const n = item.strokes.length;
    item.strokes.forEach((el, i) => {
      // slight overlap between strokes for smoother single-hand flow
      const local = GT.clamp((p / 0.88) * (n * 0.82 + 0.18) - i * 0.82);
      el.style.strokeDashoffset = (1 - local).toFixed(4);
      el.style.strokeOpacity = local > 0 ? 1 : 0;
    });
    const f = GT.smoothstep(0.72, 1, p);
    item.fills.forEach((el) => (el.style.fillOpacity = f.toFixed(3)));
    item.svg.classList.toggle("done", p >= 0.995);
  }

  GT.onTick(({ y, vh, maxScroll }) => {
    const atBottom = y >= maxScroll - 6;
    items.forEach((item) => {
      if (GT.reduce) return render(item, 1);
      const top = GT.smoothedRectTop(item.svg);
      const h = item.svg.getBoundingClientRect().height;
      if (top > vh + 40) return render(item, 0);
      if (top + h < -40) return render(item, 1);
      let p = GT.clamp((vh * 0.9 - top) / (vh * 0.52));
      if (atBottom) p = 1;
      render(item, Math.round(p * 400) / 400);
    });
  });
})();

// ---------- Scope: continuous gravity tear drops + counter bump + phone drift ----------
(() => {
  const scope = document.getElementById("scope");
  if (!scope || GT.reduce) return;
  const art = scope.querySelector(".scope-art");
  const drops = [...scope.querySelectorAll(".tear-n")];
  const label = document.getElementById("tear-count");
  let lastCount = 10;

  GT.onTick(({ vh }) => {
    const top = GT.smoothedRectTop(scope);
    const h = scope.offsetHeight;
    if (top > vh + 200 || top + h < -200) return;

    const c = top + h / 2 - vh / 2;
    const tilt = GT.clamp(c * 0.006, -2.2, 2.2);
    art.style.transform = `translate3d(0, ${GT.clamp(-c * 0.09, -56, 56).toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;

    const progress = GT.clamp((vh * 0.42 - top) / (h * 0.78));
    const continuous = progress * 9.6; // leaves at least 1 tear until bottom
    let fellCount = 0;

    drops.forEach((d, i) => {
      const local = GT.clamp(continuous - i);
      if (local >= 0.85) fellCount++;
      const grav = local * local; // accelerating gravity fall
      const ty = grav * 52;
      const op = local <= 0 ? 1 : 1 - GT.smoothstep(0.35, 1, local);
      const scale = 1 - local * 0.25;
      d.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
      d.style.opacity = op.toFixed(3);
    });

    const left = Math.max(1, 10 - fellCount);
    if (left !== lastCount && label) {
      lastCount = left;
      label.textContent = `${left} ${left === 1 ? "tear" : "tears"} left`;
      label.classList.remove("is-bump");
      void label.offsetWidth;
      label.classList.add("is-bump");
    }
  });
})();

// ---------- Gameplay panels: 3D tilt + replay SVG animation on hover ----------
(() => {
  if (GT.reduce || !GT.finePointer) return;
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.addEventListener("pointermove", (e) => {
      const r = panel.getBoundingClientRect();
      const px = (e.clientX - r.left) / (r.width || 1);
      const py = (e.clientY - r.top) / (r.height || 1);
      panel.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
      panel.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
      panel.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      panel.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    });
    panel.addEventListener("pointerenter", () => {
      panel.classList.remove("is-replay");
      void panel.offsetWidth;
      panel.classList.add("is-replay");
    });
    panel.addEventListener("pointerleave", () => {
      panel.style.setProperty("--rx", "0deg");
      panel.style.setProperty("--ry", "0deg");
    });
  });
})();

// ---------- FAQ deck: silk-smooth scroll stack + clickable chapter dots ----------
(() => {
  const section = document.getElementById("faq");
  const scroller = document.getElementById("faq-scroll");
  const stack = document.getElementById("mail-stack");
  if (!section || !scroller || !stack) return;

  const cards = [...stack.querySelectorAll(".mail")];
  const n = cards.length;
  if (n < 2) return;
  const count = document.getElementById("faq-count");
  const dotsWrap = document.getElementById("faq-dots");
  const tilt = [-2.2, 1.6, -1.2, 2, -1.8, 1.2, -1.6, 2.1, -0.9, 1.4];

  // card stack on roomy screens, accordion on phones and short (landscape) screens
  const compact = window.matchMedia("(max-width: 820px), (max-height: 560px)");
  let deck = false;
  scroller.style.setProperty("--n", n);

  // Build clickable chapter ticks
  let dots = [];
  if (dotsWrap) {
    dotsWrap.innerHTML = "";
    dots = cards.map((_, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-dot" + (i === 0 ? " is-active" : "");
      btn.setAttribute("aria-label", `Go to question ${i + 1} of ${n}`);
      btn.addEventListener("click", () => {
        const range = scroller.offsetHeight - window.innerHeight;
        const scrollerDocTop = scroller.getBoundingClientRect().top + window.scrollY;
        const target = scrollerDocTop + (range * i) / (n - 1);
        GT.scrollToY(target, 750);
      });
      dotsWrap.appendChild(btn);
      return btn;
    });
  }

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
  let lastTop = -1;

  function render(f, vel) {
    const m = Math.min(Math.floor(f), n - 1);
    const frac = m === n - 1 ? 0 : f - m;
    const w = stack.clientWidth;
    const h = stack.clientHeight;
    const top = frac < 0.5 ? m : Math.min(m + 1, n - 1);
    const vTilt = GT.clamp(vel / 1400, -1, 1) * 2.5;

    cards.forEach((el, i) => {
      let depth;
      if (i === m) depth = GT.smoothstep(0.32, 1, frac) * (n - 1);
      else if (i > m) depth = i - m - frac;
      else depth = n - m + i - frac;

      const out = i === m ? Math.sin(Math.PI * frac) : 0;
      const d = Math.min(depth, 4);
      const x = d * 10 - out * w * 0.32;
      const y = d * 13 - out * h * 0.42;
      const rot = tilt[i % tilt.length] - (i === m ? out * 11 : 0) + (i === top ? vTilt : 0);
      const scale = 1 - d * 0.045 + out * 0.03;

      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      el.style.opacity = (depth < 3 ? 1 : GT.clamp(4 - depth)).toFixed(3);
      el.style.zIndex = i === m && frac > 0 ? (frac < 0.5 ? 1000 : 0) : Math.floor((n - depth) * 10);

      const isTop = i === top;
      el.classList.toggle("is-top", isTop);
      if (top !== lastTop) el.querySelectorAll("a").forEach((a) => (a.tabIndex = isTop ? 0 : -1));
    });

    if (top !== lastTop) {
      lastTop = top;
      if (count) count.textContent = `${top + 1} / ${n}`;
      dots.forEach((dot, i) => dot.classList.toggle("is-active", i === top));
    }
  }

  GT.onTick(({ vh, vel }) => {
    if (!deck) return;
    const top = GT.smoothedRectTop(scroller);
    const range = scroller.offsetHeight - vh;
    const p = range > 0 ? GT.clamp(-top / range) : 0;
    render(p * (n - 1), vel);
  });

  function setAccordion(on) {
    section.classList.toggle("faq-acc", on);
    cards.forEach((card, i) => {
      const h = card.querySelector("h3");
      const p = card.querySelector("p");
      const question = h.textContent.trim();
      h.textContent = question;
      p.hidden = false;
      if (!on) return;

      p.id = `faq-answer-${i + 1}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-q";
      btn.textContent = question;
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-controls", p.id);
      btn.addEventListener("click", () => {
        p.hidden = !p.hidden;
        btn.setAttribute("aria-expanded", String(!p.hidden));
        window.dispatchEvent(new Event("resize")); // page height changed
      });
      h.textContent = "";
      h.append(btn);
      p.hidden = true;
    });
  }

  function setMode() {
    deck = !compact.matches && !GT.reduce;
    section.classList.toggle("faq-stack", deck);
    // clear anything the deck left on the cards
    stack.style.height = "";
    lastTop = -1;
    cards.forEach((el) => {
      el.removeAttribute("style");
      el.classList.remove("is-top");
      el.querySelectorAll("a").forEach((a) => a.removeAttribute("tabindex"));
    });
    setAccordion(compact.matches);
    if (deck) fit();
    GT.wake();
  }
  setMode();
  compact.addEventListener("change", setMode);

  window.addEventListener("resize", () => {
    if (deck) fit();
    GT.wake();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (deck) fit(); GT.wake(); });
})();

// ---------- Founding player card: 3D tilt + spring flip ----------
document.querySelectorAll(".badge-card").forEach((card) => {
  card.addEventListener("click", () => {
    card.setAttribute("aria-pressed", card.classList.toggle("is-flipped"));
  });
  if (!GT.reduce && GT.finePointer) {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / (r.width || 1);
      const py = (e.clientY - r.top) / (r.height || 1);
      card.classList.add("is-tilting");
      card.style.setProperty("--bry", `${((px - 0.5) * 18).toFixed(2)}deg`);
      card.style.setProperty("--brx", `${((0.5 - py) * 14).toFixed(2)}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.classList.remove("is-tilting");
      card.style.setProperty("--brx", "0deg");
      card.style.setProperty("--bry", "0deg");
    });
  }
});

// ---------- Ribbon: smooth continuous drift + velocity skew ----------
(() => {
  const track = document.getElementById("ribbon-track");
  if (!track || GT.reduce) return;
  const ribbon = track.closest(".ribbon");
  const strip = ribbon.querySelector(".ribbon-strip");
  const group = track.querySelector(".ribbon-group");
  ribbon.classList.add("ribbon-live");

  let gw = 0;
  let x = 0;
  let dir = 1;
  let visible = false;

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

  GT.onTick(({ vel, dt }) => {
    if (!visible || !gw) return;
    if (Math.abs(vel) > 25) dir = vel > 0 ? 1 : -1;
    x += (30 * dir + vel * 0.36) * dt;
    const wrapped = ((x % gw) + gw) % gw;
    track.style.transform = `translate3d(${-wrapped}px, 0, 0)`;

    if (strip) {
      const skew = GT.clamp(vel / 320, -6.5, 6.5);
      const tilt = GT.clamp(vel / 1800, -0.8, 0.8);
      strip.style.setProperty("--rib-skew", `${skew.toFixed(2)}deg`);
      strip.style.setProperty("--rib-tilt", `${tilt.toFixed(2)}deg`);
    }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      GT.setKeepAlive(visible);
    }).observe(ribbon);
  }

  window.addEventListener("resize", build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();
})();

// ---------- Pencil trail behind the cursor (mouse only) ----------
(() => {
  if (GT.reduce || !GT.finePointer) return;

  const canvas = document.createElement("canvas");
  canvas.className = "trail";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  const pts = [];
  const LIFE = 1400;
  const MAX = 240;
  const GAP = 160;
  let running = false;

  function size() {
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = window.innerWidth + "px";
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

      ctx.strokeStyle = `rgba(40, 40, 44, ${0.75 * fade})`;
      ctx.lineWidth = b.w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(40, 40, 44, ${0.35 * fade})`;
      ctx.lineWidth = Math.max(0.6, b.w * 0.55);
      ctx.beginPath();
      ctx.moveTo(a.x + a.j, a.y - a.j * 0.6);
      ctx.lineTo(b.x + b.j, b.y - b.j * 0.6);
      ctx.stroke();
    }

    if (pts.length) requestAnimationFrame(frame);
    else running = false;
  }

  function addPoint(x, y, now) {
    const last = pts[pts.length - 1];
    let w = 2;
    let lift = true;
    if (last) {
      const dist = Math.hypot(x - last.x, y - last.y);
      if (dist < 2.5) return;
      lift = now - last.t > GAP;
      w = Math.max(1.6, Math.min(3.4, 4 - dist / 12));
    }
    pts.push({
      x,
      y,
      t: now,
      w: w + (Math.random() - 0.5) * 0.4,
      j: (Math.random() - 0.5) * 2.6,
      lift,
    });
    if (pts.length > MAX) pts.shift();
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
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

// ---------- Logo animate in: the hero ghost flies into the navbar ----------
(() => {
  const ghost = document.getElementById("hero-ghost");
  const logo = document.querySelector(".logo");
  const mark = logo && logo.querySelector(".logo-ghost");
  if (!ghost || !mark) return;

  const flyer = ghost.cloneNode(true);
  flyer.removeAttribute("id");
  flyer.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  flyer.classList.remove("hero-ghost-hiding");
  flyer.classList.add("ghost-flyer");
  document.body.appendChild(flyer);

  GT.onTick(({ nativeY, vh }) => {
    const p = GT.clamp(nativeY / (vh * 0.45));
    const landed = p >= 1;
    const flying = !GT.reduce && p > 0 && !landed;

    logo.style.setProperty("--logo-in", GT.reduce ? (p > 0 ? 1 : 0) : GT.smoothstep(0.55, 1, p));
    logo.style.pointerEvents = p > 0 ? "" : "none";
    mark.style.visibility = landed || GT.reduce ? "" : "hidden";
    ghost.style.visibility = p > 0 && !GT.reduce ? "hidden" : "";
    flyer.style.display = flying ? "block" : "none";
    if (!flying) return;

    const from = ghost.getBoundingClientRect();
    const to = mark.getBoundingClientRect();
    const t = GT.smoothstep(0, 1, p);
    const x = GT.lerp(from.left + from.width / 2, to.left + to.width / 2, 1 - (1 - t) ** 3);
    const y = GT.lerp(from.top + from.height / 2, to.top + to.height / 2, t);
    const scale = GT.lerp(1, to.height / from.height, t);
    flyer.style.width = `${from.width}px`;
    flyer.style.height = `${from.height}px`;
    flyer.style.transform = `translate(${x - from.width / 2}px, ${y - from.height / 2}px) scale(${scale})`;
  });
})();