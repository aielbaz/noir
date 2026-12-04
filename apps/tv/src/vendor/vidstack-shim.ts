// Stands in for '@vidstack/react' in the app bundle (see vite.config.ts): the real thing is the separate
// vidstack.js, loaded by loadVidstack() before the player route renders. These only forward to it.
import {createElement} from "react";
import type * as Vidstack from "@vidstack/react";

const lib = () =>
  (window as unknown as {NoirVidstack: typeof Vidstack}).NoirVidstack;

export const MediaPlayer = ((
  props: Parameters<typeof Vidstack.MediaPlayer>[0],
) => createElement(lib().MediaPlayer, props)) as typeof Vidstack.MediaPlayer;
export const MediaProvider = ((
  props: Parameters<typeof Vidstack.MediaProvider>[0],
) =>
  createElement(lib().MediaProvider, props)) as typeof Vidstack.MediaProvider;
export const isHLSProvider = ((
  provider: Parameters<typeof Vidstack.isHLSProvider>[0],
) => lib().isHLSProvider(provider)) as typeof Vidstack.isHLSProvider;
export const useAudioOptions: typeof Vidstack.useAudioOptions = (...a) =>
  lib().useAudioOptions(...a);
export const useCaptionOptions: typeof Vidstack.useCaptionOptions = (...a) =>
  lib().useCaptionOptions(...a);
export const useMediaState: typeof Vidstack.useMediaState = (...a) =>
  lib().useMediaState(...a);
