import {useEffect, useEffectEvent, type RefObject} from "react";
import type {MediaPlayerInstance} from "@vidstack/react";
import {
  BAR,
  BUTTON_COUNT,
  PLAY_BUTTON,
  TIME_LABEL,
  type usePlayerControls,
} from "./use-player-controls";
import type {usePlayerPanel} from "./use-player-panel";
import type {useSeek} from "./use-seek";
import type {useLiveDelay} from "./use-live-delay";
import {KEY, codeOf} from "../utils/keys";
import {press as dip} from "../utils/motion";

export const SEEK_STEP = 10;
const BIG_SEEK_STEP = 30;

// Buttons in the controls row, left to right (see BUTTON_COUNT).
const BACK_BUTTON = 0;
const FORWARD_BUTTON = 2;
const SPEED_BUTTON = 3;

// A handler returns false when the key was handled but must not wake the controls.
type Handler = (e: KeyboardEvent) => void | false;
type Keymap = Partial<Record<number, Handler>>;

type Args = {
  isLive: boolean;
  // The error screen handles its own keys.
  disabled: boolean;
  player: RefObject<MediaPlayerInstance | null>;
  controls: ReturnType<typeof usePlayerControls>;
  seek: ReturnType<typeof useSeek>;
  panel: ReturnType<typeof usePlayerPanel>;
  live: ReturnType<typeof useLiveDelay>;
  togglePlay: () => void;
  toggleRemaining: () => void;
  stop: () => void;
  zap: (delta: number) => void;
};

const nothing: Handler = () => {};

// Remote control for the player: one keymap per kind of stream instead of a switch over every key.
// Keys not in the map are left alone; every handled key is swallowed and wakes the controls.
export function usePlayerKeys(args: Args) {
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const {disabled, player, controls, panel} = args;
    const p = player.current;
    if (disabled || !p || panel.isOpen()) return;
    const map = args.isLive ? liveKeys(args, p) : vodKeys(args, p);
    const handler = {...sharedKeys(args, p), ...map}[codeOf(e)];
    if (!handler) return;
    e.preventDefault();
    if (handler(e) !== false) controls.wake();
  });
  const onKeyUp = useEffectEvent((e: KeyboardEvent) => {
    args.seek.release(codeOf(e) === KEY.left || codeOf(e) === KEY.right);
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}

// The same on live TV and films.
function sharedKeys(a: Args, p: MediaPlayerInstance): Keymap {
  return {
    [KEY.space]: a.togglePlay,
    [KEY.playPause]: a.togglePlay,
    [KEY.play]: () => void p.play(),
    [KEY.pause]: () => void p.pause(),
    [KEY.stop]: a.stop,
  };
}

// On live TV the arrows only wake the overlay (too easy to zap by accident); channels change with the
// remote's CH keys, and Right catches up to live.
function liveKeys(a: Args, p: MediaPlayerInstance): Keymap {
  const catchUp = () => {
    if (a.live.isBehind()) a.live.catchUp();
  };
  const zap =
    (delta: number): Handler =>
    e => {
      if (!e.repeat) a.zap(delta);
    };
  return {
    // Hidden overlay: OK only brings it up.
    [KEY.enter]: () => {
      if (a.controls.isAwake() || p.paused) a.togglePlay();
    },
    [KEY.left]: nothing,
    [KEY.up]: nothing,
    [KEY.down]: nothing,
    [KEY.right]: catchUp,
    [KEY.fastForward]: catchUp,
    [KEY.channelUp]: zap(-1),
    [KEY.pageUp]: zap(-1),
    [KEY.channelDown]: zap(1),
    [KEY.pageDown]: zap(1),
  };
}

function vodKeys(a: Args, p: MediaPlayerInstance): Keymap {
  const {controls, seek} = a;
  const {moveFocus, focused, isVisible} = controls;

  // OK on a focused control button.
  const press = (button: number) => {
    const el = document.querySelector<HTMLElement>("[data-player-focused]");
    if (el) dip(el);
    if (button === BACK_BUTTON) seek.by(-SEEK_STEP);
    else if (button === PLAY_BUTTON) a.togglePlay();
    else if (button === FORWARD_BUTTON) seek.by(SEEK_STEP);
    else a.panel.open(button === SPEED_BUTTON ? "speed" : "tracks");
  };

  return {
    [KEY.enter]: () => {
      // Paused with the controls put away: OK just resumes, and they stay away.
      if (!isVisible() && p.paused) {
        p.play();
        return false;
      }
      // Controls away while playing: OK pauses, and the controls that come up have the play button focused.
      if (!isVisible()) {
        a.togglePlay();
        moveFocus(PLAY_BUTTON);
        return;
      }
      // With the controls showing, OK does what the focused control does; on the bar it confirms a seek in progress.
      const focus = focused();
      if (focus === TIME_LABEL) a.toggleRemaining();
      else if (focus >= 0) press(focus);
      else seek.confirmNow();
    },

    // Hidden controls: the arrows seek, and the bar takes focus so the next press seeks too.
    [KEY.left]: e => {
      const focus = focused();
      if (!isVisible()) {
        moveFocus(BAR);
        seek.hold(-1, e);
      } else if (focus === TIME_LABEL) return;
      else if (focus === 0) moveFocus(TIME_LABEL);
      else if (focus >= 0) moveFocus(focus - 1);
      else seek.hold(-1, e);
    },
    [KEY.right]: e => {
      const focus = focused();
      if (!isVisible()) {
        moveFocus(BAR);
        seek.hold(1, e);
      } else if (focus === TIME_LABEL) moveFocus(0);
      else if (focus >= 0) moveFocus(Math.min(BUTTON_COUNT - 1, focus + 1));
      else seek.hold(1, e);
    },

    // Hidden: Up or Down brings the controls up with the play button focused.
    // With nothing above the bar / below the buttons, the key puts them away.
    [KEY.up]: () => {
      const focus = focused();
      if (!isVisible()) moveFocus(PLAY_BUTTON);
      else if (focus >= 0 || focus === TIME_LABEL) moveFocus(BAR);
      else {
        controls.hide();
        return false;
      }
    },
    [KEY.down]: () => {
      if (!isVisible() || focused() === BAR) moveFocus(PLAY_BUTTON);
      else {
        controls.hide();
        return false;
      }
    },

    [KEY.rewind]: () => seek.by(-BIG_SEEK_STEP),
    [KEY.fastForward]: () => seek.by(BIG_SEEK_STEP),

    // No channels in a film.
    [KEY.channelUp]: nothing,
    [KEY.pageUp]: nothing,
    [KEY.channelDown]: nothing,
    [KEY.pageDown]: nothing,
  };
}
