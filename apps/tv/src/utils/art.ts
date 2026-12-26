import {firstImageUrl} from "./xtream";

// Most providers hand out TMDB artwork at whatever size they scraped, often the original (4K, megabytes).
// TMDB serves the same picture at fixed widths, so ask for one that matches the box it fills: it downloads
// and decodes many times faster. Other hosts' addresses are left as they are.
const TMDB = /^(https?:\/\/image\.tmdb\.org\/t\/p\/)[^/]+(\/.+)$/i;

export type ArtWidth = "w342" | "w500" | "w1280";

export const sized = (url: string | undefined, width: ArtWidth) =>
  url?.replace(TMDB, `$1${width}$2`);

// A full-screen backdrop, from any of the shapes providers send it in.
export const backdropUrl = (value: unknown) =>
  sized(firstImageUrl(value), "w1280");
