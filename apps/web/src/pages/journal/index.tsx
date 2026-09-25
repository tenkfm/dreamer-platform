import { useEffect, useState } from 'react';
import { filterDreams, useDreams } from '@/entities/dream';
import { track } from '@/shared/lib/analytics';
import {
  CloseIcon,
  Enter,
  GlassIconButton,
  Screen,
  ScreenHeader,
  SearchField,
  SearchIcon,
  Skeleton,
  SkyTitle,
} from '@/shared/ui';
import { DreamList } from '@/widgets/dream-list';
import { MonthSummaryCard } from '@/widgets/month-summary';

/** 12 Journal - month summary and every dream, newest first. */
export function JournalPage() {
  const { data: dreams, isPending } = useDreams();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => track('journal_opened'), []);

  const shown = dreams ? filterDreams(dreams, query) : [];

  return (
    <Screen className="pb-tabbar">
      <ScreenHeader
        center={<SkyTitle>Journal</SkyTitle>}
        right={
          <GlassIconButton
            label={searching ? 'Close search' : 'Search dreams'}
            icon={searching ? <CloseIcon /> : <SearchIcon />}
            aria-expanded={searching}
            onClick={() => {
              setSearching((s) => !s);
              setQuery('');
            }}
          />
        }
      />
      <div className="mt-10 flex flex-col gap-[22px] px-screen">
        {searching ? (
          <SearchField
            label="Search dreams"
            placeholder="Search your dreams"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="animate-enter-up"
          />
        ) : (
          <Enter delay={0.3}>
            <MonthSummaryCard />
          </Enter>
        )}
        {isPending ? (
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[74px]" />
            ))}
          </div>
        ) : (
          <DreamList dreams={shown} emptyText={query ? `No dreams match “${query}”.` : undefined} />
        )}
      </div>
    </Screen>
  );
}
