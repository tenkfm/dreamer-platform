import type { DreamSummary } from '@dreamer/shared/web';
import { DreamRow, groupByMonth } from '@/entities/dream';
import { paths } from '@/shared/config/paths';
import { MicIcon, PrimaryButton, SectionHeader } from '@/shared/ui';

/** The journal grouped by month; rows enter one after another. */
export function DreamList({
  dreams,
  emptyText,
}: {
  dreams: readonly DreamSummary[];
  emptyText?: string;
}) {
  if (dreams.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
        <p className="text-body text-ink-2">
          {emptyText ?? 'Your journal is waiting for its first dream.'}
        </p>
        {!emptyText && (
          <PrimaryButton to={paths.record} icon={<MicIcon size={20} />} className="max-w-[260px]">
            Tell a dream
          </PrimaryButton>
        )}
      </div>
    );
  }
  const now = new Date();
  let index = 0;
  return (
    <div className="flex flex-col gap-[22px]">
      {groupByMonth(dreams, now).map((group) => (
        <section key={group.key} aria-label={group.heading}>
          <SectionHeader title={group.heading} className="e mb-3" />
          <div className="flex flex-col gap-2.5">
            {group.dreams.map((dream) => (
              <DreamRow
                key={dream.id}
                dream={dream}
                now={now}
                delay={Math.min(0.55 + 0.08 * index++, 1.2)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
