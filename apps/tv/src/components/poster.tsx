import {useEffect, useRef, useState, useSyncExternalStore} from "react";
import {cn} from "../utils/cn";
import {sized, type ArtWidth} from "../utils/art";

// Pictures shown recently. The provider's images carry no real cache lifetime, so the browser keeps
// re-checking them with the server; while an Image object still refers to one, it is reused at once. That
// way a card that comes back shows its picture immediately instead of blanking and fading in again.
const KEPT = 250; // the most recent ones; older ones are let go to spare the TV's memory
const shown = new Map<string, HTMLImageElement>();
function keep(url: string) {
  const image = shown.get(url) ?? new Image();
  if (!image.src) image.src = url;
  shown.delete(url);
  shown.set(url, image);
  if (shown.size > KEPT) shown.delete(shown.keys().next().value!);
}

// A list being scrolled through at speed (a key held down) mounts hundreds of cards
// that are gone a moment later. Their pictures aren't requested while that lasts,
// so when it stops the network is free for the ones actually on screen.
let scrolling = false;
const listeners = new Set<() => void>();
export function setFastScrolling(value: boolean) {
  if (scrolling === value) return;
  scrolling = value;
  listeners.forEach(l => l());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const PRELOAD_DELAY = 150; // cards near the screen (not on it) load a moment after the visible ones

// Image that fades in once decoded and falls back to the title if it fails.
// Providers' artwork is slow and often broken, so both states matter.
export default function Poster({
  src: original,
  width = "w342",
  title,
  contain = false,
  className,
}: {
  src?: string;
  width?: ArtWidth;
  title: string;
  contain?: boolean;
  className?: string;
}) {
  const src = sized(original, width);
  const [state, setState] = useState<"loading" | "ready" | "error">(
    src ? (shown.has(src) ? "ready" : "loading") : "error",
  );
  // Cached pictures show at once; the rest start loading when they are on screen (or soon after, if just near it).
  const [requested, setRequested] = useState(() => !!src && shown.has(src));
  const fast = useSyncExternalStore(subscribe, () => scrolling);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (requested || fast || !el) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) setRequested(true);
      },
      {rootMargin: "400px 0px"},
    );
    observer.observe(el);
    const timer = window.setTimeout(() => setRequested(true), PRELOAD_DELAY);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [requested, fast]);

  // A card that goes away before its picture has arrived gives up the download, freeing the connection
  // for the ones now on screen.
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (el && !el.complete) el.removeAttribute("src");
    };
  }, []);

  if (state === "error") {
    return (
      <span className="p-4 text-center text-sm text-[#667684]">{title}</span>
    );
  }

  return (
    <img
      ref={ref}
      src={requested ? src : undefined}
      alt=""
      decoding="async"
      onLoad={() => {
        if (src) keep(src);
        setState("ready");
      }}
      onError={() => setState("error")}
      className={cn(
        "transition-opacity duration-200",
        state === "ready" ? "opacity-100" : "opacity-0",
        contain
          ? "size-[80%] object-contain"
          : "size-full rounded-lg object-cover",
        className,
      )}
    />
  );
}
