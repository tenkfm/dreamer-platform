import type { WeekStrip } from '@dreamer/shared/web';
import { useWeekStrip } from '@/entities/insight';
import { cx } from '@/shared/lib/cx';
import { CheckBadge, GlassCard, Skeleton } from '@/shared/ui';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function caption(count: number): string {
  if (count === 0) return 'No dreams caught yet this week';
  return `${count} ${count === 1 ? 'dream' : 'dreams'} caught this week`;
}

function Strip({ week }: { week: WeekStrip }) {
  let popIndex = 0;
  return (
    <ol className="grid grid-cols-7 justify-items-center">
      {week.days.map((day, i) => {
        const delay = day.caught ? 1.14 + 0.12 * popIndex++ : 0;
        return (
          <li key={day.date} className="flex flex-col items-center gap-1.5">
            {day.caught ? (
              <CheckBadge size={38} pop delay={delay} className="shadow-thumb" />
            ) : (
              <span
                aria-hidden
                className="h-[38px] w-[38px] rounded-full border-[1.5px] border-line/40"
              />
            )}
            <span
              className={cx(
                'text-small font-medium leading-3 text-ink-3',
                day.isToday && 'text-ink',
              )}
            >
              {day.letter}
              <span className="sr-only">
                {` ${DAY_NAMES[i]}${day.caught ? ', dream caught' : ''}${day.isToday ? ', today' : ''}`}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "This week" card on Today: the week strip and how many dreams were caught. */
export function WeekCard() {
  const { data: week } = useWeekStrip();
  if (!week) return <Skeleton className="h-24" radius={26} />;
  return (
    <GlassCard
      as="section"
      radius={26}
      aria-label="This week"
      className="flex h-24 flex-col justify-between px-3 pb-2.5 pt-3"
    >
      <Strip week={week} />
      <p className="text-center text-secondary text-ink-2">{caption(week.count)}</p>
    </GlassCard>
  );
}
