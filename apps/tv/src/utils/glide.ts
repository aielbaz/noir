// Scrolling that follows the focus, as TV apps do it. The scroll position is set at once, and the content is
// shown where it was and slid to where it now is. That slide is a transform on a layer of its own, which the
// graphics chip animates by itself: it stays at full frame rate while the app is busy with the key press.
// (Scrolling frame by frame, ours or the browser's, dropped to about 35 frames a second on the TV.)
//
// What slides is marked `data-slide="x"` or `data-slide="y"` (with `will-change-transform`); nothing inside
// it may be `fixed`. Anything unmarked simply jumps.

export type Axis = "scrollTop" | "scrollLeft";

type Curve = [x1: number, y1: number, x2: number, y2: number];

// Sets off quickly and lands softly. A longer way takes a little longer: about 0.24s for a card, 0.3s for a
// Home row.
const SETTLE: Curve = [0.25, 0.55, 0.3, 1];
const durationFor = (distance: number) =>
  Math.min(420, 180 + Math.abs(distance) * 0.18);

type Slide = {
  animation: Animation;
  by: number;
  duration: number;
  curve: Curve;
};
const running = new WeakMap<Element, Slide>();

// How fast a slide is going right now, in pixels a millisecond.
function speed({animation, by, duration, curve}: Slide) {
  const [x1, y1, x2, y2] = curve;
  const at = (t: number, a: number, b: number) =>
    3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * b + t ** 3;
  const done = Math.min(1, Number(animation.currentTime ?? 0) / duration);
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (at(mid, x1, x2) < done) low = mid;
    else high = mid;
  }
  const step = (a: number, b: number) => at(low + 0.001, a, b) - at(low, a, b);
  return (by * (step(y1, y2) / step(x1, x2))) / duration;
}

// A press that arrives mid-slide carries on at the speed the content already has, so it neither brakes nor
// lurches: the new curve's first stretch is tilted to match it.
function onward(velocity: number, by: number, duration: number): Curve {
  const x1 = 0.3;
  const y1 = Math.max(0, Math.min(1, ((velocity * duration) / by) * x1));
  return [x1, y1, 0.35, 1];
}

const contentOf = (from: Element, axis: Axis) =>
  from.closest<HTMLElement>(
    `[data-slide="${axis === "scrollTop" ? "y" : "x"}"]`,
  );

// How far the content is still shown from where it really is: take it off a measured position.
export function offset(from: Element, axis: Axis) {
  const content = contentOf(from, axis);
  if (!content) return 0;
  const {transform} = getComputedStyle(content);
  if (transform === "none") return 0;
  const matrix = new DOMMatrix(transform);
  return axis === "scrollTop" ? matrix.m42 : matrix.m41;
}

export function glide(
  scroller: Element,
  axis: Axis,
  to: number,
  from: Element,
) {
  const [size, view] =
    axis === "scrollTop"
      ? [scroller.scrollHeight, scroller.clientHeight]
      : [scroller.scrollWidth, scroller.clientWidth];
  const shown = offset(from, axis);
  const start = scroller[axis];
  scroller[axis] = Math.max(0, Math.min(to, size - view - Math.min(shown, 0)));
  const moved = scroller[axis] - start;
  const content = contentOf(from, axis);
  if (!moved || !content) return;
  const last = running.get(content);
  // ("pending", just started, is a state this TV's browser reports too.)
  const sliding = !!last && last.animation.playState !== "finished";
  const velocity = sliding ? speed(last) : 0;
  // The clock's reading now, taken off the old slide (this TV's browser has no `document.timeline`).
  const now =
    sliding && last.animation.startTime !== null
      ? Number(last.animation.startTime) + Number(last.animation.currentTime)
      : null;
  last?.animation.cancel();
  const by = shown + moved;
  // A long way is jumped: back to a remembered place, or presses coming so fast that the slide has fallen
  // far behind. So is every move while a key is held in a grid.
  if (content.hasAttribute("data-fast") || Math.abs(by) > view * 1.5) return;
  const duration = durationFor(by);
  const curve = sliding ? onward(velocity, by, duration) : SETTLE;
  const animation = content.animate(
    [
      {
        transform:
          axis === "scrollTop"
            ? `translate3d(0, ${by}px, 0)`
            : `translate3d(${by}px, 0, 0)`,
      },
      {transform: "translate3d(0, 0, 0)"},
    ],
    {duration, easing: `cubic-bezier(${curve.join(", ")})`},
  );
  // Timed from the moment the content's place was read: left to itself it would start a frame or more later,
  // holding still where the last slide had already moved on from.
  if (now !== null) animation.startTime = now;
  running.set(content, {animation, by, duration, curve});
}
