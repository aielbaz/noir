import {useEffect} from "react";
import {buttonVariants} from "../button";
import {BackIcon, RetryIcon} from "../icons";
import {KEY, codeOf} from "../../utils/keys";

// Left/Right/OK pick between Retry and Back. Capture phase, so the spatial-navigation
// library (which listens first and swallows keys) can't eat them.
function useButtonKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (![KEY.left, KEY.right, KEY.enter].includes(codeOf(e) as never))
        return;
      const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          "[data-error-actions] button",
        ),
      );
      if (!buttons.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const current = buttons.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      if (codeOf(e) === KEY.enter) {
        (buttons[current] ?? buttons[0]).click();
        return;
      }
      const step = codeOf(e) === KEY.left ? -1 : 1;
      const next = Math.min(buttons.length - 1, Math.max(0, current + step));
      buttons[next].focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

export default function ErrorScreen({
  message,
  onRetry,
  onBack,
}: {
  message: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  useButtonKeys();
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-black text-center">
      <p className="text-2xl text-white">Couldn't play this stream</p>
      <p className="max-w-xl text-base text-white/50">{message}</p>
      <div data-error-actions className="flex gap-4">
        <button
          autoFocus
          onClick={onRetry}
          className={buttonVariants({variant: "primary", ring: true})}>
          <RetryIcon className="mr-3 size-6" />
          Retry
        </button>
        <button onClick={onBack} className={buttonVariants({ring: true})}>
          <BackIcon className="mr-3 size-6" />
          Back
        </button>
      </div>
    </div>
  );
}
