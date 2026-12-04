// Key codes: standard keyboard plus the LG remote's media/channel keys.
export const KEY = {
  enter: 13,
  space: 32,
  left: 37,
  up: 38,
  right: 39,
  down: 40,
  pageUp: 33,
  pageDown: 34,
  pause: 19,
  yellow: 405,
  playPause: 179,
  rewind: 412,
  stop: 413,
  play: 415,
  fastForward: 417,
  channelUp: 427,
  channelDown: 428,
  back: 461,
} as const;

export const isArrow = (code: number) => code >= KEY.left && code <= KEY.down;

// The one place that reads the key code. `KeyboardEvent.keyCode` is deprecated, but the LG remote's
// media, channel, colour and Back keys report no usable `key` or `code` (just "Unidentified"), so
// the code is the only way to tell them apart.
export const codeOf = (e: {keyCode: number}) => e.keyCode;
