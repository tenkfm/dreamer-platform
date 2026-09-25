/** Onboarding progress: active dot 26 x 8, the rest 8 x 8 at 25%. */
export function PageDots({ index, count = 3 }: { index: number; count?: number }) {
  return (
    <div
      role="img"
      aria-label={`Step ${index + 1} of ${count}`}
      className="flex justify-center gap-2"
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="h-2 rounded-full bg-accent transition-all duration-500 ease-soft"
          style={{ width: i === index ? 26 : 8, opacity: i === index ? 1 : 0.25 }}
        />
      ))}
    </div>
  );
}
