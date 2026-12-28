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

  grid.classList.add("journey");
  if (!reduce) grid.classList.add("is-live");
  grid.insertAdjacentHTML("afterbegin", `
    <svg class="route" aria-hidden="true">
      <path class="ink-line"/>
      <g class="marker-pos"><g class="marker"><g transform="rotate(35)">
        <path d="M0 0 L-8 -18 H8 Z" fill="#ddcb84"/>
        <path d="M-12 -18 H12 L15 -34 H-15 Z" fill="#fffdf7"/>
        <rect x="-17" y="-112" width="34" height="78" rx="7" fill="#70402d"/>
        <rect x="-17" y="-92" width="34" height="30" fill="#f6e9c8"/>
      </g></g></g>
    </svg>`);
  const line = grid.querySelector(".ink-line");
  const marker = grid.querySelector(".marker-pos");
  let length = 0, samples = [], queued = false;

  function build() {
    const W = grid.clientWidth, H = grid.clientHeight;
    const narrow = matchMedia("(max-width: 820px)").matches;
    const points = [[narrow ? 18 : W * 0.5, 0]];
    panels.forEach((p, i) => {
      const x = narrow ? (i % 2 ? 30 : 8) : W * (i % 2 ? 0.2 : 0.8);
      points.push([x, p.offsetTop + p.offsetHeight / 2]);
    });
    points.push([narrow ? 18 : W * 0.5, H]);
    let d = `M${points[0]}`;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const mid = (ay + by) / 2;
      d += ` C${ax},${mid} ${bx},${mid} ${bx},${by}`;
    }
    line.setAttribute("d", d);
    length = line.getTotalLength();
    line.style.strokeDasharray = `${length} ${length + 60}`;
    samples = Array.from({ length: 401 }, (_, i) => line.getPointAtLength((length * i) / 400).y);
    draw();
  }

  function draw() {
    queued = false;
    const H = grid.clientHeight;
    const y = reduce ? H : Math.min(H, Math.max(0, innerHeight * 0.7 - grid.getBoundingClientRect().top));
    let i = samples.findIndex((s) => s >= y - 0.5);
    if (i < 0) i = 400;
    const at = (length * i) / 400;
    const tip = line.getPointAtLength(at);
    line.style.strokeDashoffset = length - at;
    line.style.opacity = at ? 1 : 0;
    marker.setAttribute("transform", `translate(${tip.x} ${tip.y})`);
    marker.style.display = reduce || !at ? "none" : "";
    panels.forEach((p) => p.classList.toggle("is-on", reduce || y >= p.offsetTop + 40));
  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", build);
  new ResizeObserver(build).observe(grid);
  build();
})();
