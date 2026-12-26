import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import {Link, type LinkProps} from "@tanstack/react-router";
import {
  FocusContext,
  useFocusable,
} from "@noriginmedia/norigin-spatial-navigation";
import {cn} from "../utils/cn";
import {press} from "../utils/motion";

// The library only hands out setFocus through its hook; keep a reference so
// code outside a component (e.g. a history handler) can move focus by key.
let setFocusByKey: (key: string) => void = () => {};
export const sendFocus = (key: string) => setFocusByKey(key);

// The spatial-navigation library swallows the OK (Enter) key, which stops the
// browser from synthesising a click on the focused element. Register OK as an
// explicit click instead.
const clickOnEnter = (el: HTMLElement | null) => () => el?.click();

const topOf = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

// Nothing focusable sits above the page's first control, so "nearest" would leave
// whatever is above it (hero, page title, header) scrolled out of sight. Reaching
// the first control means "back to the top".
function isFirstControl(el: HTMLElement) {
  // Only near the top of the page can this be the first control, and the first
  // control is among the first few in the document: no need to measure a long list.
  if (topOf(el) > window.innerHeight) return false;
  // Pinned panels (sticky/fixed) don't scroll with the page, so they say nothing about its top.
  const scrolls = (c: Element) => !c.closest(".sticky, .fixed");
  if (!scrolls(el)) return false;
  const candidates = document.querySelectorAll<HTMLElement>(
    "main button, main a, main input",
  );
  let highest = Infinity;
  let seen = 0;
  for (let i = 0; i < candidates.length && seen < 40; i++) {
    const c = candidates[i];
    if (c.offsetParent === null || !scrolls(c)) continue;
    seen++;
    highest = Math.min(highest, topOf(c));
  }
  return topOf(el) - highest < 2;
}

// The closest ancestor that scrolls in that direction.
function scrollerOf(el: HTMLElement, side: "x" | "y") {
  for (
    let p = el.parentElement;
    p && p !== document.body && p !== document.documentElement;
    p = p.parentElement
  ) {
    const style = getComputedStyle(p);
    const overflow = side === "x" ? style.overflowX : style.overflowY;
    if (overflow !== "auto" && overflow !== "scroll") continue;
    if (side === "x" && p.scrollWidth > p.clientWidth) return p;
    // A sideways row reports vertical overflow settings too; it isn't what scrolls a page up and down.
    if (
      side === "y" &&
      p.scrollHeight > p.clientHeight + 1 &&
      p.scrollWidth <= p.clientWidth
    )
      return p;
  }
  return null;
}

const px = (value: string) => parseFloat(value) || 0;

// Glide there, using the browser's own smooth scrolling: it costs far less than moving things from a script.
// A held key (presses close together) moves at once, or every new press would restart the glide and the
// screen would fall behind the focus. So does a long way (coming back to a remembered place).
let quick = false;
let lastReveal = 0;
function scrollToward(el: Element, side: "top" | "left", to: number) {
  const view = side === "top" ? el.clientHeight : el.clientWidth;
  const from = side === "top" ? el.scrollTop : el.scrollLeft;
  const far = Math.abs(to - from) > view * 1.5;
  el.scrollTo({[side]: to, behavior: quick || far ? "auto" : "smooth"});
}

// Slide the element's row so it is in view. In an anchored row (Home) the focused card always takes the
// first position and the row moves under it; elsewhere the row moves just enough.
function revealAcross(el: HTMLElement, anchored: boolean) {
  const scroller = scrollerOf(el, "x");
  if (!scroller) return;
  const style = getComputedStyle(scroller);
  const box = scroller.getBoundingClientRect();
  const card = el.getBoundingClientRect();
  const left = box.left + px(style.scrollPaddingLeft);
  const right = box.right - px(style.scrollPaddingRight);
  let by = 0;
  if (anchored || card.left < left) by = card.left - left;
  else if (card.right > right) by = card.right - right;
  if (by) scrollToward(scroller, "left", scroller.scrollLeft + by);
}

// And the page (or the panel it is in) up or down, keeping the element's `scroll-margin` around it.
function revealDown(el: HTMLElement) {
  const own = scrollerOf(el, "y");
  // Pinned panels don't move with the page.
  if (!own && el.closest(".sticky, .fixed")) return;
  const scroller = own ?? document.scrollingElement!;
  const box = own?.getBoundingClientRect();
  const style = getComputedStyle(el);
  const padding = own ? getComputedStyle(own) : undefined;
  const rect = el.getBoundingClientRect();
  const top = (box?.top ?? 0) + px(padding?.scrollPaddingTop ?? "");
  const bottom =
    (box?.bottom ?? window.innerHeight) -
    px(padding?.scrollPaddingBottom ?? "");
  const above = rect.top - px(style.scrollMarginTop) - top;
  const below = rect.bottom + px(style.scrollMarginBottom) - bottom;
  const by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
  if (by) scrollToward(scroller, "top", scroller.scrollTop + by);
}

const ROW_TOP = 0.06; // of the screen's height

// Focus that comes from the pointer hovering a control: the control is already under the cursor,
// so nothing may scroll (and wheel-scrolling under a still pointer must not drag focus around).
let pointerFocusing = false;

// Keep the focused element on screen.
const reveal = (e: {currentTarget: HTMLElement}) => {
  if (pointerFocusing) return;
  const el = e.currentTarget;
  const now = Date.now();
  quick = now - lastReveal < 180;
  lastReveal = now;
  // `data-anchored`: a Home row. The focused one is brought up to the top of the screen, past the banner.
  const row = el.closest<HTMLElement>("[data-anchored]");
  revealAcross(el, !!row);
  const page = document.scrollingElement!;
  if (row)
    scrollToward(
      page,
      "top",
      page.scrollTop +
        row.getBoundingClientRect().top -
        window.innerHeight * ROW_TOP,
    );
  else if (isFirstControl(el)) scrollToward(page, "top", 0);
  // In a grid the focused card's row is kept mid-screen, whichever way you got there.
  else if (el.closest("[data-grid]")) {
    const card = el.getBoundingClientRect();
    scrollToward(
      page,
      "top",
      page.scrollTop + card.top + card.height / 2 - window.innerHeight / 2,
    );
  } else revealDown(el);
};

// `plain` skips the default focus ring so a component can draw its own
// (e.g. a card that rings only its poster).
type FocusButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  focusKey?: string;
  plain?: boolean;
};

export function FocusButton({
  className,
  focusKey,
  onFocus,
  plain,
  ...props
}: FocusButtonProps) {
  const {ref, focusKey: key} = useFocusable({
    focusKey,
    onEnterPress: () => {
      if (ref.current) press(ref.current);
      clickOnEnter(ref.current)();
    },
  });
  return (
    <button
      type="button"
      ref={ref}
      data-fk={key}
      onFocus={e => {
        reveal(e);
        onFocus?.(e);
      }}
      className={cn(plain ? "outline-none" : "tv-focus", className)}
      {...props}
    />
  );
}

export function FocusInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {focusKey?: string}) {
  const {focusKey, ...rest} = props;
  // Reaching the field with the arrows only highlights it: a field being focused opens the on-screen
  // keyboard, which would pop up on the way past. It is read-only until the user clicks it or presses OK.
  const [editing, setEditing] = useState(false);
  const opening = useRef(false);
  const {ref} = useFocusable({
    focusKey,
    onEnterPress: () => open(),
  });
  // Focus has to move off and back on once the field is editable: that is what raises the keyboard.
  const open = () => {
    const el = ref.current;
    if (!el || editing || opening.current) return;
    opening.current = true;
    el.readOnly = false;
    setEditing(true);
    el.blur();
    el.focus();
    el.click();
    opening.current = false;
  };
  // Enter while typing means "done": close the keyboard but keep the spatial focus here.
  // Stopped so spatial navigation doesn't treat it as another press and reopen the field.
  const done = (e: KeyboardEvent<HTMLInputElement>) => {
    rest.onKeyDown?.(e);
    // Only while editing: on a highlighted field, OK must reach the navigation and open it.
    if (e.currentTarget.readOnly) return;
    if (e.key !== "Enter" || document.activeElement !== e.currentTarget) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
  };
  return (
    <input
      ref={ref}
      readOnly={!editing}
      onFocus={reveal}
      onClick={open}
      onBlur={() => {
        if (!opening.current) setEditing(false);
      }}
      className={cn("tv-focus", className)}
      {...rest}
      onKeyDown={done}
    />
  );
}

export function FocusLink({
  className,
  focusKey,
  ...props
}: LinkProps & {className?: string; focusKey?: string}) {
  const {ref, focusKey: key} = useFocusable({
    focusKey,
    onEnterPress: () => clickOnEnter(ref.current)(),
  });
  return (
    <Link
      ref={ref}
      data-fk={key}
      onFocus={reveal}
      className={cn("tv-focus", className)}
      {...props}
    />
  );
}

// Groups focusables so arrow navigation remembers where you were in a section.
export function FocusScope({
  children,
  className,
  focusWhen = true,
  preferredChildFocusKey,
  restoreKey,
  focusKey: scopeKey,
  onFocusWithin,
  rememberChild = true,
}: {
  children: ReactNode;
  className?: string;
  focusWhen?: boolean;
  preferredChildFocusKey?: string;
  // Focus this child first (e.g. the card the user left) when it exists.
  restoreKey?: string;
  // Stable key so other code can send focus here (setFocus restores the last-focused child).
  focusKey?: string;
  // Re-enter on the last focused child (default). Turn off to always use preferredChildFocusKey.
  rememberChild?: boolean;
  // Fires when focus enters or leaves anything inside this scope.
  onFocusWithin?: (hasFocus: boolean) => void;
}) {
  const {
    ref,
    focusKey,
    focusSelf,
    setFocus,
    getCurrentFocusKey,
    hasFocusedChild,
  } = useFocusable({
    focusKey: scopeKey,
    trackChildren: true,
    saveLastFocusedChild: rememberChild,
    preferredChildFocusKey,
  });

  useEffect(() => {
    setFocusByKey = setFocus;
  }, [setFocus]);

  useEffect(() => {
    onFocusWithin?.(hasFocusedChild);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFocusedChild]);

  useEffect(() => {
    if (!focusWhen) return;
    if (restoreKey) {
      setFocus(restoreKey);
      if (getCurrentFocusKey() === restoreKey) return;
    }
    focusSelf();
    // restoreKey is only meaningful on the render that first enables focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusWhen, focusSelf]);

  return (
    <FocusContext.Provider value={focusKey}>
      <div ref={ref} className={className}>
        {children}
      </div>
    </FocusContext.Provider>
  );
}

const isTyping = () =>
  (document.activeElement instanceof HTMLInputElement ||
    document.activeElement instanceof HTMLTextAreaElement) &&
  !document.activeElement.readOnly;

// The Magic Remote's pointer highlights what it hovers, the same way the arrow keys do. Only a real
// movement counts: the browser re-sends mouse events after a scroll with the pointer unchanged.
export function hoverToFocus() {
  let lastX = -1;
  let lastY = -1;
  window.addEventListener(
    "mousemove",
    e => {
      if (e.clientX === lastX && e.clientY === lastY) return;
      lastX = e.clientX;
      lastY = e.clientY;
      // Typing: the pointer is on its way to the on-screen keyboard, over whatever lies between. Moving
      // focus off the field would close the keyboard. Done typing (Enter, Back, a click elsewhere) blurs it.
      if (isTyping()) return;
      const el =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-fk]")
          : null;
      if (!el || el === document.activeElement) return;
      pointerFocusing = true;
      try {
        setFocusByKey(el.dataset.fk!);
      } finally {
        pointerFocusing = false;
      }
    },
    {passive: true},
  );
}
