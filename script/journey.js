// Gameplay route: the marker draws the line as you scroll; cards arrive when it reaches them.
(() => {
  const grid = document.querySelector("#gameplay .gameplay-grid");
  if (!grid) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const panels = [...grid.querySelectorAll(".panel")];

  panels.forEach((p) => {
    const h = p.querySelector("h3");
    const words = h.textContent.trim().split(/\s+/);
    h.textContent = "";
    words.forEach((w, i) => {
      const s = document.createElement("span");
      s.className = "word";
      s.style.setProperty("--i", i);
      s.textContent = w;
      h.append(s, " ");
    });
  });

  // touch screens can't hover, so a tap replays the card's drawing
  if (!reduce && matchMedia("(hover: none)").matches) {
    panels.forEach((p) => p.addEventListener("click", () => {
      p.classList.remove("is-replay");
      void p.offsetWidth;
      p.classList.add("is-replay");
    }));
  }

  grid.classList.add("journey");
  if (!reduce) grid.classList.add("is-live");
  grid.insertAdjacentHTML("afterbegin", `
    <svg class="route" aria-hidden="true">
      <path class="ink-line"/>
      <circle class="end-dot" r="24"/>
    </svg>
    <svg class="route hand" aria-hidden="true">
      <g class="marker-pos"><g class="marker-size"><g class="marker">
        <path d="M-14 0 H14 L11 -14 L-11 -8 Z" class="nib"/>
        <path d="M-12 -10 L12 -15 L13 -21 H-13 Z"/>
        <path d="M-13 -21 H13 C15 -30 20 -31 20 -40 H-20 C-20 -31 -15 -30 -13 -21 Z"/>
        <path d="M-20 -40 L-19 -86 H19 L20 -40 Z"/>
        <path d="M-19 -69 H19 V-56 H-19 Z" class="band"/>
        <path d="M-20 -47 H20"/>
        <path d="M-20 -86 H20 L18 -114 Q17 -120 11 -120 H-11 Q-17 -120 -18 -114 Z"/>
      </g></g></g>
    </svg>`);
  const line = grid.querySelector(".ink-line");
  const dot = grid.querySelector(".end-dot");
  const pos = grid.querySelector(".marker-pos");
  const size = grid.querySelector(".marker-size");
  const marker = grid.querySelector(".marker");
  // stops = [y on the page, line length drawn by then]
  let length = 0, stops = [], current = 0, frame = 0, narrow = false, phone = false;

  function build() {
    const W = grid.clientWidth, H = grid.clientHeight;
    narrow = matchMedia("(max-width: 820px)").matches;
    phone = matchMedia("(max-width: 600px)").matches;
    const points = [[phone ? 16 : narrow ? 30 : W * 0.5, 0]];
    panels.forEach((p, i) => {
      const x = phone ? (i % 2 ? 22 : 10) : narrow ? (i % 2 ? 44 : 16) : W * (i % 2 ? 0.2 : 0.8);
      points.push([x, p.offsetTop + p.offsetHeight / 2]);
    });
    points.push([phone ? 16 : narrow ? 30 : W * 0.5, H - 40]);

    let d = `M${points[0]}`;
    stops = [[0, 0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const my = (ay + by) / 2;
      if (i === 3) { // the loop, halfway between cards 2 and 3
        const mx = (ax + bx) / 2, s = bx > ax ? 1 : -1;
        const k = phone ? 12 : narrow ? 36 : 80, h = phone ? 36 : narrow ? 60 : 100;
        d += ` C${ax},${my} ${mx - s * k},${my} ${mx},${my}`;
        d += ` C${mx + s * k},${my} ${mx + s * k},${my - h} ${mx},${my - h}`;
        d += ` C${mx - s * k},${my - h} ${mx - s * k},${my} ${mx},${my}`;
        d += ` C${mx + s * k},${my} ${bx},${my} ${bx},${by}`;
      } else {
        d += ` C${ax},${my} ${bx},${my} ${bx},${by}`;
      }
      line.setAttribute("d", d);
      stops.push([by, line.getTotalLength()]);
    }
    length = stops[stops.length - 1][1];
    line.style.strokeDasharray = `${length} ${length + 60}`;
    const [ex, ey] = points[points.length - 1];
    dot.setAttribute("cx", ex);
    dot.setAttribute("cy", ey);
    dot.setAttribute("r", phone ? 9 : narrow ? 14 : 24);
    size.setAttribute("transform", `scale(${phone ? 9 / 28 : narrow ? 12 / 28 : 1})`);
    queue();
  }

  function draw() {
    frame = 0;
    const y = reduce ? grid.clientHeight : innerHeight * 0.7 - grid.getBoundingClientRect().top;
    let target = y <= 0 ? 0 : length;
    for (let i = 1; i < stops.length; i++) {
      const [ay, al] = stops[i - 1], [by, bl] = stops[i];
      if (y > ay && y <= by) target = al + ((bl - al) * (y - ay)) / (by - ay);
    }
    // ease toward the target so the hand glides instead of jumping
    current = reduce || Math.abs(target - current) < 1 ? target : current + (target - current) * 0.14;
    const tip = line.getPointAtLength(current);
    const done = current >= length - 1;
    line.style.strokeDashoffset = length - current;
    line.style.opacity = current ? 1 : 0;
    // swing left and right in step with the line being drawn
    marker.setAttribute("transform", `rotate(${done ? 32 : 32 + Math.sin(current / 60) * 7})`);
    pos.setAttribute("transform", `translate(${tip.x} ${tip.y})`);
    pos.style.display = reduce || !current ? "none" : "";
    grid.classList.toggle("is-done", done);
    panels.forEach((p) => p.classList.toggle("is-on", reduce || y >= p.offsetTop + 40));
    if (current !== target) queue();
  }

  const queue = () => { if (!frame) frame = requestAnimationFrame(draw); };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", build);
  new ResizeObserver(build).observe(grid);
  build();
})();