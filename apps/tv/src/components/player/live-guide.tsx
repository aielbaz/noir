import {useClock} from "../../hooks/use-clock";
import type {useEpg} from "../../hooks/use-epg";

const clock = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

// What is on now and next on a live channel.
export default function LiveGuide({epg}: {epg: ReturnType<typeof useEpg>}) {
  const now = useClock() / 1000;
  const {current, next} = epg;
  if (!current) {
    return (
      <div className="max-w-4xl space-y-3">
        <p className="text-lg text-white/40">No programme information</p>
      </div>
    );
  }
  const progress = Math.min(
    100,
    Math.max(0, ((now - current.start) / (current.end - current.start)) * 100),
  );
  return (
    <div className="max-w-4xl space-y-3">
      <p className="text-2xl text-white">
        {current.title}
        <span className="ml-4 text-lg text-white/50">
          {clock(current.start)} – {clock(current.end)}
        </span>
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
        <div
          className="h-full rounded-full bg-white"
          style={{width: `${progress}%`}}
        />
      </div>
      {next && (
        <p className="text-lg text-white/50">
          Next · {next.title} · {clock(next.start)}
        </p>
      )}
    </div>
  );
}
