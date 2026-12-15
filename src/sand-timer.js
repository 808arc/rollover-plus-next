// A small drawn hourglass. Its 30 grains fall one by one.
const NS = "http://www.w3.org/2000/svg";
const ROWS = [7, 7, 6, 5, 3, 2]; // grains per row of the upper half, from its surface to the neck
const STEP = 1.45;
const GLASS = "M3 1h14M3 23h14M4 1c0 6 5 8 5 11s-5 5-5 11M16 1c0 6-5 8-5 11s5 5 5 11";
// From the middle of each row outwards, as sand runs.
const SPOTS = ROWS.flatMap((n, row) => Array.from({ length: n }, (_, i) => [10 + (i - (n - 1) / 2) * STEP, 2.9 + row * 1.4])
  .sort(([a], [b]) => Math.abs(a - 10) - Math.abs(b - 10)));
export const GRAINS = SPOTS.length;

export const still = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export function sandTimer(parent) {
  const add = (to, tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    to.append(el);
    return el;
  };
  const svg = add(parent, "svg", { class: "rp-glass", viewBox: "0 0 20 24" });
  add(svg, "path", { d: GLASS });
  const above = SPOTS.map(([cx, cy]) => add(svg, "circle", { cx, cy, r: 0.6 }));
  const below = SPOTS.map(([cx, cy]) => add(svg, "circle", { cx, cy: 24 - cy, r: 0.6 }));
  let shown = null;
  // `fallen` = how many grains are down. A single new one is seen falling.
  return (fallen, turned = false) => {
    if (fallen === shown && !turned) return;
    above.forEach((grain, i) => grain.classList.toggle("is-off", i < fallen));
    below.forEach((grain, i) => grain.classList.toggle("is-off", i >= fallen));
    if (!still()) {
      if (turned) svg.animate?.({ transform: ["rotate(-180deg)", "none"] }, { duration: 700, easing: "ease-in-out" });
      else if (shown !== null && fallen === shown + 1) {
        const [x, y] = SPOTS[fallen - 1];
        below[fallen - 1].animate?.({ transform: [`translate(${10 - x}px, ${y - 12}px)`, `translate(${10 - x}px, 0)`, "none"] }, { duration: 650, easing: "ease-in" });
      }
    }
    shown = fallen;
  };
}
