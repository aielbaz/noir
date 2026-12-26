// The small movements that answer the remote. Only transforms are animated, which the TV draws cheaply.
import {KEY, codeOf, isArrow} from "./keys";

// A keyframe added on top of whatever the element already does (the focused one is slightly scaled).
function nudged(el: HTMLElement, extra: string) {
  const base = getComputedStyle(el).transform;
  return base === "none" ? extra : `${base} ${extra}`;
}

function play(el: HTMLElement, extra: string, duration: number) {
  const rest = nudged(el, "translate(0, 0)");
  el.animate(
    [{transform: rest}, {transform: nudged(el, extra)}, {transform: rest}],
    {duration, easing: "ease-out"},
  );
}

// OK pressed: the control dips, as if pushed. Once per press, not for every repeat of a held key.
let lastPress = 0;
export function press(el: HTMLElement) {
  const held = Date.now() - lastPress < 200;
  lastPress = Date.now();
  if (!held) play(el, "scale(0.95)", 180);
}

// An arrow that leads nowhere (the end of a row, the bottom of a list): the control leans that way and
// springs back, so the press is seen to have been heard.
export function bumpAtEdges() {
  window.addEventListener(
    "keydown",
    e => {
      const code = codeOf(e);
      if (!isArrow(code) || e.repeat) return;
      if (window.location.hash.startsWith("#/player")) return;
      const el = document.activeElement as HTMLElement | null;
      if (!el?.dataset.fk) return;
      if (el instanceof HTMLInputElement && !el.readOnly) return;
      // Left and Right on the banner's buttons change the title shown.
      const sideways = code === KEY.left || code === KEY.right;
      if (sideways && el.dataset.fk.startsWith("hero-")) return;
      const before = el.getBoundingClientRect();
      window.setTimeout(() => {
        const after = el.getBoundingClientRect();
        if (
          document.activeElement !== el ||
          Math.abs(after.left - before.left) > 2 ||
          Math.abs(after.top - before.top) > 2
        )
          return;
        const x = code === KEY.left ? -10 : code === KEY.right ? 10 : 0;
        const y = code === KEY.up ? -10 : code === KEY.down ? 10 : 0;
        play(el, `translate(${x}px, ${y}px)`, 220);
      }, 60);
    },
    true,
  );
}

// A title too long for its card slides along while the card has focus, then starts over. The card marks the
// text with `data-marquee`, inside its one-line, truncated element.
const SPEED = 60; // pixels a second
const WAIT_MS = 1200; // long enough that passing over a card moves nothing
let sliding: {text: HTMLElement; animation: Animation} | undefined;

export function stopMarquee() {
  if (!sliding) return;
  const {text, animation} = sliding;
  sliding = undefined;
  animation.cancel();
  text.style.display = "";
  text.parentElement!.style.textOverflow = "";
}

export function startMarquee(card: HTMLElement) {
  stopMarquee();
  const text = card.querySelector<HTMLElement>("[data-marquee]");
  const line = text?.parentElement;
  if (!text || !line) return;
  const over = line.scrollWidth - line.clientWidth;
  if (over <= 0) return;
  // Arabic titles run the other way, so they slide the other way.
  const to = getComputedStyle(line).direction === "rtl" ? over : -over;
  const travel = (over / SPEED) * 1000;
  const total = WAIT_MS + travel + WAIT_MS;
  text.style.display = "inline-block";
  line.style.textOverflow = "clip";
  const animation = text.animate(
    [
      {transform: "translateX(0)", offset: 0},
      {transform: "translateX(0)", offset: WAIT_MS / total},
      {transform: `translateX(${to}px)`, offset: (WAIT_MS + travel) / total},
      {transform: `translateX(${to}px)`, offset: 1},
    ],
    {duration: total, iterations: Infinity},
  );
  sliding = {text, animation};
}
