import {cn} from "../../utils/cn";

function LiveBadge({behind, paused}: {behind: number; paused: boolean}) {
  const live = !behind && !paused;
  return (
    <span
      className={cn(
        "flex items-center rounded-md px-3 py-1.5 text-sm font-semibold tracking-wider text-white",
        live ? "bg-red-600" : "bg-white/20",
      )}>
      <span
        className={cn(
          "mr-2.5 size-2 rounded-full bg-white",
          live && "animate-pulse",
        )}
      />
      {behind ? `~${behind}s BEHIND` : paused ? "PAUSED" : "LIVE"}
    </span>
  );
}

function GoLiveButton({onClick}: {onClick: () => void}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={onClick}
      className="tv-focus flex items-center rounded-full bg-white py-3 pl-6 pr-5 text-xl font-semibold text-black">
      <span className="mr-3 size-2.5 rounded-full bg-red-600" />
      Go live
      <svg
        viewBox="0 0 24 24"
        className="ml-2 size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden>
        <path d="M9 6l6 6-6 6" />
      </svg>
    </button>
  );
}

// Above the controls: what is playing (and for live TV, whether it is current).
export default function TitleRow({
  name,
  group,
  dimmed,
  live,
}: {
  name?: string;
  group?: string;
  dimmed: boolean;
  // Only for live TV.
  live?: {
    behind: number;
    paused: boolean;
    channelNumber?: number;
    catchUp: () => void;
  };
}) {
  return (
    <div
      className={cn(
        "rise mb-6 flex items-center gap-4 transition-opacity duration-150",
        dimmed && "opacity-30",
      )}>
      {live && <LiveBadge behind={live.behind} paused={live.paused} />}
      <h1 dir="auto" className="truncate text-4xl font-semibold text-white">
        {name}
      </h1>
      {live?.channelNumber && (
        <span className="text-2xl text-white/50">CH {live.channelNumber}</span>
      )}
      {group && <span className="truncate text-xl text-white/50">{group}</span>}
      {live && live.behind > 0 && (
        <div className="flex flex-1 justify-end">
          <GoLiveButton onClick={live.catchUp} />
        </div>
      )}
    </div>
  );
}
