import {useCallback, useMemo} from "react";
import {useApp} from "../context/app-provider";
import {getChannelList, getEpisodeQueue} from "../utils/playback-context";
import {addRecentChannel} from "../utils/recents";
import {streamUrl as buildStreamUrl} from "../utils/xtream";

// What plays after or around the current stream: the channel list for live TV (zapping), the next episode for series.
export function usePlaybackQueue(id: string | undefined, isLive: boolean) {
  const {creds, play} = useApp();

  const liveId =
    isLive && id?.startsWith("live:") ? Number(id.slice(5)) : undefined;
  // The list is module state; the player is remounted per stream, so reading it once per mount is enough.
  const channels = useMemo(() => (isLive ? getChannelList() : []), [isLive]);
  const channelIndex = channels.findIndex(c => c.stream_id === liveId);

  const queue = !isLive ? getEpisodeQueue() : [];
  const queueIndex = queue.findIndex(q => q.id === id);
  const nextEpisode = queueIndex >= 0 ? queue[queueIndex + 1] : undefined;

  const zap = useCallback(
    (delta: number) => {
      if (!creds || channels.length < 2 || channelIndex < 0) return;
      const target =
        channels[(channelIndex + delta + channels.length) % channels.length];
      addRecentChannel(target);
      play(
        {
          name: target.name,
          type: "live",
          streamUrl: buildStreamUrl(creds, "live", target.stream_id!),
          id: `live:${target.stream_id}`,
          image: target.stream_icon || undefined,
        },
        {replace: true},
      );
    },
    [creds, channels, channelIndex, play],
  );

  const playNextEpisode = useCallback(() => {
    if (!nextEpisode) return;
    play(
      {
        name: nextEpisode.name,
        type: "episode",
        streamUrl: nextEpisode.streamUrl,
        id: nextEpisode.id,
        group: nextEpisode.group,
        image: nextEpisode.image,
      },
      {replace: true},
    );
  }, [nextEpisode, play]);

  return {liveId, channelIndex, zap, nextEpisode, playNextEpisode};
}
