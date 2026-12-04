import {
  CaptionsIcon,
  Forward10Icon,
  PauseIcon,
  PlayIcon,
  Replay10Icon,
} from "../icons";
import {BAR, TIME_LABEL} from "../../hooks/use-player-controls";
import {SEEK_STEP} from "../../hooks/use-player-keys";
import type {useSeek} from "../../hooks/use-seek";
import ProgressBar from "./progress-bar";
import RoundButton from "./round-button";
import TimeLabel from "./time-label";

// The progress bar and the buttons under it, for films and episodes.
export default function VodControls({
  focus,
  seek,
  glide,
  paused,
  rate,
  showRemaining,
  onToggleRemaining,
  onTogglePlay,
  onSeekFraction,
  onOpenPanel,
}: {
  focus: number;
  seek: ReturnType<typeof useSeek>;
  glide: boolean;
  paused: boolean;
  rate: number;
  showRemaining: boolean;
  onToggleRemaining: () => void;
  onTogglePlay: () => void;
  onSeekFraction: (fraction: number) => void;
  onOpenPanel: (kind: "speed" | "tracks") => void;
}) {
  return (
    <>
      <ProgressBar
        glide={glide}
        seekEnds={seek.ended}
        scrub={seek.scrub}
        from={seek.scrubFrom}
        focused={focus === BAR}
        onSeek={onSeekFraction}
      />
      {/* Three equal-width zones keep the buttons exactly centred. */}
      <div className="mt-5 flex items-center">
        <div className="flex-1">
          <TimeLabel
            remaining={showRemaining}
            focused={focus === TIME_LABEL}
            onToggle={onToggleRemaining}
          />
        </div>
        <div className="flex flex-none items-center gap-3">
          <RoundButton
            label="Back 10 seconds"
            focused={focus === 0}
            onClick={() => seek.by(-SEEK_STEP)}>
            <Replay10Icon className="size-9" />
          </RoundButton>
          <RoundButton
            label={paused ? "Play" : "Pause"}
            focused={focus === 1}
            onClick={onTogglePlay}
            large>
            {paused ? (
              <PlayIcon className="size-9" />
            ) : (
              <PauseIcon className="size-9" />
            )}
          </RoundButton>
          <RoundButton
            label="Forward 10 seconds"
            focused={focus === 2}
            onClick={() => seek.by(SEEK_STEP)}>
            <Forward10Icon className="size-9" />
          </RoundButton>
        </div>
        <div className="flex flex-1 items-center justify-end gap-3">
          <RoundButton
            label="Playback speed"
            focused={focus === 3}
            onClick={() => onOpenPanel("speed")}>
            <span className="text-xl font-bold">{rate}×</span>
          </RoundButton>
          <RoundButton
            label="Audio and subtitles"
            focused={focus === 4}
            onClick={() => onOpenPanel("tracks")}>
            <CaptionsIcon className="size-9" />
          </RoundButton>
        </div>
      </div>
    </>
  );
}
