import {useToast} from "../utils/toast";

export default function Toaster() {
  const toast = useToast();
  // In the player the foot of the screen holds the controls.
  const edge = window.location.hash.startsWith("#/player")
    ? "top-12"
    : "bottom-12";
  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 ${edge} z-[60] flex justify-center`}>
      {toast && (
        <div
          key={toast.id}
          className="rise rounded-full bg-white px-7 py-3 text-lg font-semibold text-black shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          {toast.text}
        </div>
      )}
    </div>
  );
}
