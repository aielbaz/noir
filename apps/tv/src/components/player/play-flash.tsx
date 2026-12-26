import {useState} from "react";
import {PauseIcon, PlayIcon} from "../icons";

// Play and pause answer in the middle of the picture, where the eyes are, and are gone again: the controls
// may be hidden, and a frozen picture alone says little.
export default function PlayFlash({paused}: {paused: boolean}) {
  const [shown, setShown] = useState({paused, count: 0});
  if (shown.paused !== paused) setShown({paused, count: shown.count + 1});
  // Nothing on opening: only a change is announced.
  if (!shown.count) return null;
  const Icon = shown.paused ? PauseIcon : PlayIcon;
  return (
    <div
      key={shown.count}
      aria-hidden
      className="flash pointer-events-none absolute left-1/2 top-1/2 z-10 -ml-14 -mt-14 flex size-28 items-center justify-center rounded-full bg-black/60 text-white opacity-0">
      <Icon className="size-14" />
    </div>
  );
}
