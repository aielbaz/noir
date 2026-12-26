import {createLazyFileRoute} from "@tanstack/react-router";
import type {PlayerSearch} from "./player";
import {useCallback, useEffect, useRef, useState} from "react";
import {
  MediaPlayer,
  MediaProvider,
  type MediaPlayerInstance,
} from "@vidstack/react";
import "@vidstack/react/player/styles/base.css";

import {useApp} from "../context/app-provider";
import {useEpg} from "../hooks/use-epg";
import {formatSize, useStreamSize} from "../hooks/use-stream-size";
import {getSettings, useSettings} from "../utils/settings";
import {cn} from "../utils/cn";
import {useExitNotice} from "../hooks/use-exit-notice";
import {useSeek} from "../hooks/use-seek";
import {usePlayerPanel} from "../hooks/use-player-panel";
import {useProgressSaving} from "../hooks/use-progress-saving";
import {useResume} from "../hooks/use-resume";
import {useStreamHealth} from "../hooks/use-stream-health";
import {useLiveDelay} from "../hooks/use-live-delay";
import {usePlayerControls} from "../hooks/use-player-controls";
import {usePlayerKeys} from "../hooks/use-player-keys";
import {usePlaybackQueue} from "../hooks/use-playback-queue";
import {useShowRemaining} from "../hooks/use-show-remaining";
import ErrorScreen from "../components/player/error-screen";
import LiveGuide from "../components/player/live-guide";
import SeekOverlay from "../components/player/seek-overlay";
import {SpeedMenu, TrackMenu} from "../components/player/menus";
import Spinner from "../components/player/spinner";
import PlayFlash from "../components/player/play-flash";
import {onProviderChange, sourceFor} from "../components/player/stream";
import TitleRow from "../components/player/title-row";
import UpNextCard from "../components/player/up-next-card";
import VodControls from "../components/player/vod-controls";
import {BAR} from "../hooks/use-player-controls";

// Remounted per stream, so zapping channels or advancing episodes starts every
// piece of per-stream state (resume point, retries, progress) from scratch.
export const Route = createLazyFileRoute("/player")({
  component: RouteComponent,
});

function RouteComponent() {
  const search = Route.useSearch();
  return search.streamUrl ? (
    <PlayerView key={search.streamUrl} search={search} />
  ) : (
    <NoStream />
  );
}

function NoStream() {
  const {stopPlay} = useApp();
  useEffect(() => stopPlay(), [stopPlay]);
  return null;
}

function PlayerView({search}: {search: PlayerSearch}) {
  const {stopPlay} = useApp();
  const player = useRef<MediaPlayerInstance>(null);
  const lastPointer = useRef({x: 0, y: 0});
  const settings = useSettings();
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(() => getSettings().defaultSpeed);
  // Bumped to make the player start the stream again (a reconnect, a retry, "go live").
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt(a => a + 1), []);

  const {id, group, name, image, type, streamUrl: currentUrl = ""} = search;
  const isLive = type === "live";

  const panel = usePlayerPanel();
  const progress = useProgressSaving({
    id,
    group,
    name,
    image,
    type,
    streamUrl: currentUrl,
  });
  const resume = useResume(player, id, attempt);
  const health = useStreamHealth({
    isLive,
    attempt,
    streamUrl: currentUrl,
    reload,
    beforeReconnect: () => {
      if (!isLive) resume.restartAt(progress.position());
    }, // a movie picks up where it broke
  });
  const live = useLiveDelay(isLive, `${attempt}:${currentUrl}`, reload);
  const seek = useSeek(player, {enabled: !isLive, canSeek: resume.settled});
  const controls = usePlayerControls({
    paused,
    held: !!health.error || !!panel.panel || seek.scrub !== null,
  });
  // The first Back only asks "again to exit". (Not while a menu or the error screen is up.)
  const exitNotice = useExitNotice(!!panel.panel || !!health.error);

  const streamSize = useStreamSize(type, id, group);
  const [showRemaining, toggleRemaining] = useShowRemaining();
  const queue = usePlaybackQueue(id, isLive);
  const epg = useEpg(queue.liveId);

  const togglePlay = useCallback(() => {
    const p = player.current;
    if (!p) return;
    if (p.paused) p.play();
    else p.pause();
  }, []);

  usePlayerKeys({
    isLive,
    disabled: !!health.error,
    player,
    controls,
    seek,
    panel,
    live,
    togglePlay,
    toggleRemaining,
    stop: stopPlay,
    zap: queue.zap,
  });

  // Pointer remotes jitter constantly; only a real movement counts as activity.
  const {wake} = controls;
  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const {x, y} = lastPointer.current;
      if (Math.hypot(e.clientX - x, e.clientY - y) < 12) return;
      lastPointer.current = {x: e.clientX, y: e.clientY};
      wake();
    },
    [wake],
  );

  // Controls and title stay up while paused (VOD), otherwise they time out.
  const visible = controls.visible;

  return (
    <main
      className={cn(
        "relative flex h-screen w-full items-center justify-center overflow-hidden bg-black",
        !visible && "cursor-none",
      )}
      onPointerMove={onPointerMove}
      onPointerDown={wake}>
      <MediaPlayer
        key={attempt}
        ref={player}
        src={sourceFor(currentUrl, isLive)}
        autoPlay
        // The remote is handled here. The library's own shortcuts wake up once anything inside the
        // player holds DOM focus (the TV puts it on a control after the pointer was used) and then
        // swallow every key before it reaches this page.
        keyDisabled
        // The TV plays HLS natively and quickly; through hls.js its MSE never reports
        // the appended data, so live streams sat frozen for ~40 s.
        preferNativeHLS
        playbackRate={isLive ? 1 : rate}
        playsInline
        streamType={isLive ? "live" : "on-demand"}
        className="h-full w-full bg-black font-sans"
        onProviderChange={onProviderChange}
        onCanPlay={health.playable}
        onSeeked={seek.landed}
        onPlay={() => setPaused(false)}
        onPause={() => {
          setPaused(true);
          progress.persist();
        }}
        onTimeUpdate={({currentTime}) => {
          // Until the saved position is applied the clock is still near 0; saving that would
          // overwrite where the user actually was.
          if (!resume.settled()) return;
          health.recovered();
          resume.reached(currentTime);
          progress.record(currentTime, player.current?.duration ?? 0);
        }}
        onEnded={() => {
          progress.persist();
          if (queue.nextEpisode && settings.autoplayNext)
            queue.playNextEpisode();
          else stopPlay();
        }}
        onError={e => health.fail(e.message)}>
        <MediaProvider className="size-full [&>video]:size-full [&>video]:object-contain" />

        {!health.error && (
          <Spinner
            reconnecting={health.reconnecting}
            retry={health.retries}
            onStall={() => health.fail("Playback stalled.")}
          />
        )}

        {/* Title + controls: one layer that fades in on activity and out after a few seconds. */}
        {/* A pointer click must not leave DOM focus on a control: the remote's keys drive `controls.focus`, not the browser's focus. */}
        <div
          onMouseDown={e => e.preventDefault()}
          className={cn(
            "absolute inset-0 transition-opacity duration-300",
            visible ? "opacity-100" : "pointer-events-none opacity-0",
          )}>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[26rem] bg-gradient-to-t from-black/90 via-black/60 to-transparent" />

          {/* Comes up a little as it fades in, and settles back as it goes. */}
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 px-16 pb-12 transition-transform duration-300 ease-out",
              !visible && "translate-y-4",
            )}>
            {streamSize && (
              <span className="mb-3 inline-block rounded-md bg-white px-3 py-0.5 text-sm font-semibold text-black">
                {formatSize(streamSize)}
              </span>
            )}
            <TitleRow
              name={name}
              group={search.channelGroup}
              dimmed={seek.scrub !== null}
              live={
                isLive
                  ? {
                      behind: live.behind,
                      paused,
                      channelNumber:
                        queue.channelIndex >= 0
                          ? queue.channelIndex + 1
                          : undefined,
                      catchUp: live.catchUp,
                    }
                  : undefined
              }
            />
            {isLive ? (
              <LiveGuide epg={epg} />
            ) : (
              <VodControls
                focus={controls.focus}
                seek={seek}
                glide={resume.glides}
                paused={paused}
                rate={rate}
                showRemaining={showRemaining}
                onToggleRemaining={toggleRemaining}
                onTogglePlay={togglePlay}
                onOpenPanel={panel.open}
                onSeekFraction={fraction => {
                  const p = player.current;
                  if (p && Number.isFinite(p.duration))
                    seek.to(fraction * p.duration);
                }}
              />
            )}
          </div>
        </div>

        {!health.error && <PlayFlash paused={paused} />}

        <SeekOverlay
          scrub={seek.scrub}
          from={seek.scrubFrom}
          sent={seek.sent}
          okWorks={controls.focus === BAR}
          jumped={seek.jumped}
        />

        {exitNotice && (
          <div className="pointer-events-none absolute left-1/2 top-12 z-30 -translate-x-1/2 rounded-full bg-black/70 px-7 py-3 text-2xl font-medium text-white">
            Press <span className="font-semibold">Back</span> again to exit
          </div>
        )}

        {queue.nextEpisode && (
          <UpNextCard
            episode={queue.nextEpisode}
            enabled={settings.upNextCard}
            autoplay={settings.autoplayNext}
            raised={visible}
            onPlay={queue.playNextEpisode}
          />
        )}

        {panel.panel === "speed" && (
          <SpeedMenu onClose={panel.close} rate={rate} onRate={setRate} />
        )}
        {panel.panel === "tracks" && <TrackMenu onClose={panel.close} />}

        {health.error && (
          <ErrorScreen
            message={health.error}
            onRetry={health.retry}
            onBack={stopPlay}
          />
        )}
      </MediaPlayer>
    </main>
  );
}
