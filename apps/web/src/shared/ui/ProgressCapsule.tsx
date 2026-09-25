/** Quiz progress: 6 px capsule, navy fill growing in, "1 of 2" in white over the sky. */
export function ProgressCapsule({
  step,
  total,
  label,
}: {
  step: number;
  total: number;
  label: string;
}) {
  const percent = Math.round((step / total) * 100);
  return (
    <div className="flex items-center gap-2.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/55"
      >
        <div className="h-full animate-grow rounded-full bg-cta" style={{ width: `${percent}%` }} />
      </div>
      <span className="sky-text text-label font-medium">
        {step} of {total}
      </span>
    </div>
  );
}
