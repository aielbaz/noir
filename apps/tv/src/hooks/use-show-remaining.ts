import {useCallback, useState} from "react";

const REMAINING_KEY = "streambox_time_remaining";

// Elapsed or remaining time on the left of the bar: a viewing habit, so it is remembered.
export function useShowRemaining() {
  const [showRemaining, setShowRemaining] = useState(
    () => localStorage.getItem(REMAINING_KEY) === "1",
  );
  const toggle = useCallback(() => {
    setShowRemaining(v => {
      try {
        localStorage.setItem(REMAINING_KEY, v ? "0" : "1");
      } catch {
        /* storage full: just this session */
      }
      return !v;
    });
  }, []);
  return [showRemaining, toggle] as const;
}
