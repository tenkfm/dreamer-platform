/*
  The slow camera of the dream video (Ken Burns): where the image sits in
  each frame. Fractional pixels on purpose - Skia draws them with smoothing,
  so the move glides instead of stepping a whole pixel every few frames, as
  ffmpeg's zoompan did.
*/

/** The image covers the frame at this zoom from the first frame, leaving room for the drift. */
const ZOOM_FROM = 1.04;
const ZOOM_TO = 1.16;
/** A sideways sway and a rise, as shares of the frame. */
const SWAY = 0.025;
const RISE = 0.02;

export interface Placement {
  /** Top-left corner of the drawn image in the frame. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Eases in and out: the camera starts and stops gently. */
const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** `t` 0..1 through the video; the image always covers the whole frame. */
export function cameraAt(
  t: number,
  image: { width: number; height: number },
  frame: { width: number; height: number },
): Placement {
  const e = ease(clamp(t, 0, 1));
  const cover = Math.max(frame.width / image.width, frame.height / image.height);
  const scale = cover * (ZOOM_FROM + (ZOOM_TO - ZOOM_FROM) * e);
  const width = image.width * scale;
  const height = image.height * scale;
  const x = (frame.width - width) / 2 + frame.width * SWAY * Math.sin(Math.PI * t);
  const y = (frame.height - height) / 2 - frame.height * RISE * e;
  return {
    x: clamp(x, frame.width - width, 0),
    y: clamp(y, frame.height - height, 0),
    width,
    height,
  };
}
