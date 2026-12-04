// What the app uses from vidstack. Built on its own into vidstack.js (see vite.config.ts) and loaded
// when the player opens, so the TV doesn't parse a third of the app on every launch.
export {
  MediaPlayer,
  MediaProvider,
  isHLSProvider,
  useAudioOptions,
  useCaptionOptions,
  useMediaState,
} from "@vidstack/react";
