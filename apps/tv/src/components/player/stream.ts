import {isHLSProvider, type MediaProviderAdapter} from "@vidstack/react";

// Providers usually serve live streams as .ts but also expose HLS at .m3u8,
// which is what browsers can actually play.
const processUrl = (url: string, isLive: boolean) =>
  isLive && url.endsWith(".ts") ? url.replace(/\.ts$/, ".m3u8") : url;

// What the player is given for a stream url.
export function sourceFor(url: string, isLive: boolean) {
  const src = processUrl(url, isLive);
  return {
    src,
    type: src.endsWith(".m3u8")
      ? ("application/x-mpegurl" as const)
      : ("video/mp4" as const),
  };
}

// hls.js ships next to the app as its own file (see vite.config.ts) and is only
// fetched if the player really needs it: the TV plays HLS natively, so the main
// script stays half the size. Not pulled from a CDN, which the TV may block.
export function onProviderChange(provider: MediaProviderAdapter | null) {
  if (isHLSProvider(provider)) {
    provider.library = "./hls.min.js"; // vidstack loads it as a script and reads window.Hls
  }
}
