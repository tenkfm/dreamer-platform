import { useId, useState } from 'react';
import type { Interpretation, Lens } from '@dreamer/shared/web';
import { lensTitle } from '@/entities/lens';
import { cx } from '@/shared/lib/cx';
import { ChevronDownIcon, ExpandableText, GlassCard, PillButton, SectionHeader } from '@/shared/ui';
import { VoicePlayer } from '@/features/read-aloud';

/** The main interpretation: overline + lens pill, read-aloud player, the text. */
export function MainInterpretationCard({
  lens,
  interpretation,
}: {
  lens: Lens;
  interpretation: Interpretation;
}) {
  const reading = interpretation.lenses[lens];
  return (
    <GlassCard
      as="section"
      radius={26}
      aria-label="Your interpretation"
      className="flex flex-col gap-3.5 p-[18px]"
    >
      <div className="flex items-center justify-between gap-2.5">
        <span className="text-overline uppercase text-overline">Your interpretation</span>
        <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-white/80 px-2.5 text-label font-medium text-ink">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-peach" />
          {lensTitle(lens)}
        </span>
      </div>
      <VoicePlayer
        key={lens}
        text={reading.text}
        lens={lens}
        durationSeconds={reading.audioSeconds}
      />
      <p key={`text-${lens}`} className="animate-fade-in text-body-long text-ink">
        {reading.text}
      </p>
    </GlassCard>
  );
}

function LensCard({
  lens,
  text,
  expanded,
  onToggle,
  onPromote,
}: {
  lens: Lens;
  text: string;
  expanded: boolean;
  onToggle: () => void;
  onPromote: () => void;
}) {
  const bodyId = useId();
  return (
    <div className="glass lift rounded-option px-4 py-3.5">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={onToggle}
        className="flex w-full items-center gap-2.5 text-left text-icon"
      >
        <span className="flex-1 text-body-strong text-ink">{lensTitle(lens)}</span>
        <ChevronDownIcon
          size={18}
          className={cx(
            'shrink-0 transition-transform duration-[350ms] ease-soft',
            expanded && 'rotate-180',
          )}
        />
      </button>
      <ExpandableText
        id={bodyId}
        text={text}
        expanded={expanded}
        wrapperClassName="mt-2"
        className="text-body-sm text-ink-2"
      />
      {expanded && (
        <PillButton onClick={onPromote} className="mt-3 h-8 animate-fade-in-fast">
          Make this my main lens
        </PillButton>
      )}
    </div>
  );
}

/** "Other perspectives": the two lenses not chosen, collapsible, each promotable to main. */
export function OtherPerspectives({
  lenses,
  interpretation,
  onPromote,
}: {
  lenses: Lens[];
  interpretation: Interpretation;
  onPromote: (lens: Lens) => void;
}) {
  const [open, setOpen] = useState<Partial<Record<Lens, boolean>>>({});
  return (
    <section aria-label="Other perspectives" className="flex flex-col gap-2.5">
      <SectionHeader
        title="Other perspectives"
        trailing={<span className="text-label text-ink-3">{lenses.length} more lenses</span>}
      />
      {lenses.map((lens) => (
        <LensCard
          key={lens}
          lens={lens}
          text={interpretation.lenses[lens].text}
          expanded={!!open[lens]}
          onToggle={() => setOpen((o) => ({ ...o, [lens]: !o[lens] }))}
          onPromote={() => {
            setOpen({});
            onPromote(lens);
          }}
        />
      ))}
    </section>
  );
}
