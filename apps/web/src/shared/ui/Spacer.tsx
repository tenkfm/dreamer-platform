/**
 * Flexible vertical gap for full-height screens. It grows up to `max` - the
 * gap of the 844 px design - and gives way down to `min` on shorter phones, so
 * a screen matches the design where it fits and still keeps its CTA in view
 * where it does not. `fill` takes whatever is left once every capped gap is
 * full (the space above the page dots and CTAs).
 */
export function Spacer({
  max,
  min = 16,
  fill = false,
}: {
  max?: number;
  min?: number;
  fill?: boolean;
}) {
  return (
    <div
      aria-hidden
      style={
        fill
          ? // An auto margin takes the space left once every capped gap has reached its max.
            { marginTop: 'auto', height: min }
          : { flex: '1 1 0px', maxHeight: max, minHeight: Math.min(min, max ?? min) }
      }
    />
  );
}
