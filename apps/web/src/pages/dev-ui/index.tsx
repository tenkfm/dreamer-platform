import { useState, type ReactNode } from 'react';
import type { Emotion, Lens, PlanId, Recurrence } from '@dreamer/shared/web';
import { LIBRARY_SYMBOLS, PLANS } from '@dreamer/shared/web';
import { EMOTION_META, EMOTION_ORDER, EmotionTag } from '@/entities/emotion';
import { LENS_OPTIONS } from '@/entities/lens';
import { SymbolCard, SymbolTile } from '@/entities/symbol';
import { PlanPicker } from '@/features/billing';
import { VoicePlayer } from '@/features/read-aloud';
import { GOAL_OPTIONS } from '@/features/onboarding';
import {
  BellIcon,
  BottomSheet,
  CheckBadge,
  Chip,
  ClockIcon,
  ConfirmDialog,
  ExpandableText,
  FilterChips,
  GlassCard,
  GlassIconButton,
  GlassPill,
  Logo,
  MicIcon,
  MoonIcon,
  Orb,
  PageDots,
  PillButton,
  PrimaryButton,
  ProgressCapsule,
  RadioCards,
  SearchField,
  SecondaryButton,
  Segmented,
  SettingsGroup,
  SettingsIcon,
  SettingsNavRow,
  SettingsToggleRow,
  Skeleton,
  Sparkle,
  SparkleIcon,
  Spinner,
  TextArea,
  TextField,
  TextLinkButton,
  Toggle,
  WaveBars,
  useToast,
} from '@/shared/ui';

const COLORS = [
  'bg',
  'text-primary',
  'text-secondary',
  'text-tertiary',
  'overline',
  'icon',
  'icon-soft',
  'accent',
  'cta',
  'peach',
  'tab-inactive',
  'segment-inactive',
  'destructive',
  'record-dot',
];

const TYPE_SCALE = [
  ['text-display', 'display 26/32 · 500'],
  ['text-title', 'title 24/30 · 500'],
  ['text-transcript', 'transcript 18/27 · 500'],
  ['text-heading', 'heading 18/24 · 500'],
  ['text-body-strong', 'bodyStrong 15/21 · 500'],
  ['text-body', 'body 15/21'],
  ['text-body-long', 'body long 15/23'],
  ['text-button', 'button 16 · 500'],
  ['text-link', 'link 14'],
  ['text-secondary', 'secondary 13/18'],
  ['text-label', 'label 12/16'],
  ['text-small', 'small 11/14'],
  ['text-overline uppercase', 'OVERLINE 11/14 · 1.4'],
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-overline uppercase text-overline">{title}</h2>
      {children}
    </section>
  );
}

/** Design-system preview (dev only, docs/06 M0-M1): tokens, type scale and every component. */
export function DevUiPage() {
  const toast = useToast();
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]?.value ?? 'UNDERSTAND');
  const [lens, setLens] = useState<Lens>('PSYCHOLOGY');
  const [plan, setPlan] = useState<PlanId>('YEARLY');
  const [recurrence, setRecurrence] = useState<Recurrence>('SOMETIMES');
  const [on, setOn] = useState(true);
  const [emotions, setEmotions] = useState<Emotion[]>(['ANXIETY', 'CONFUSION']);
  const [category, setCategory] = useState<'a' | 'b' | 'c'>('a');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [expanded, setExpanded] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-app flex-col gap-8 px-screen pb-16 pt-screen-top">
      <div className="flex flex-col items-center gap-1">
        <Logo large />
        <p className="sky-text text-label tracking-tagline">DESIGN SYSTEM</p>
      </div>

      <Section title="Colors">
        <div className="grid grid-cols-4 gap-2">
          {COLORS.map((name) => (
            <div
              key={name}
              className="flex flex-col items-center gap-1 text-center text-small text-ink-3"
            >
              <span
                className="h-10 w-full rounded-tile border border-white"
                style={{ background: `var(--${name})` }}
              />
              {name}
            </div>
          ))}
          {EMOTION_ORDER.map((emotion) => (
            <div key={emotion} className="flex flex-col items-center gap-1 text-small text-ink-3">
              <span
                className="h-10 w-full rounded-tile"
                style={{ background: EMOTION_META[emotion].color }}
              />
              {EMOTION_META[emotion].label}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type scale">
        <GlassCard className="flex flex-col gap-2 p-4">
          {TYPE_SCALE.map(([cls, label]) => (
            <p key={label} className={`${cls} text-ink`}>
              {label}
            </p>
          ))}
          <p className="font-logo text-logo font-semibold italic text-accent">Dreamer logo</p>
        </GlassCard>
      </Section>

      <Section title="Buttons">
        <PrimaryButton icon={<SparkleIcon size={20} />}>Interpret my dream</PrimaryButton>
        <PrimaryButton loading>Loading</PrimaryButton>
        <SecondaryButton>Continue with Google</SecondaryButton>
        <TextLinkButton>I already have an account</TextLinkButton>
        <div className="flex items-center gap-3">
          <PillButton>See the pattern</PillButton>
          <GlassIconButton label="Settings" icon={<SettingsIcon />} />
          <GlassIconButton label="Night mode" icon={<MoonIcon />} />
          <GlassIconButton size={56} label="Mic" icon={<MicIcon />} />
          <Spinner />
        </div>
      </Section>

      <Section title="Orb, dots, progress">
        <div className="flex items-center justify-around">
          <Orb
            glyph={<MicIcon size={38} strokeWidth={2} />}
            label="Record"
            onClick={() => toast.show({ message: 'Orb pressed' })}
          />
          <Orb frame={110} orb={70} fast glyph={<MoonIcon size={28} />} />
        </div>
        <PageDots index={1} />
        <ProgressCapsule step={1} total={2} label="Quiz progress" />
        <WaveBars height={40} />
      </Section>

      <Section title="Radio cards">
        <RadioCards label="Goal" options={GOAL_OPTIONS} value={goal} onChange={setGoal} />
        <RadioCards label="Lens" options={LENS_OPTIONS} value={lens} onChange={setLens} />
        <PlanPicker plans={[PLANS.YEARLY, PLANS.WEEKLY]} value={plan} onChange={setPlan} />
      </Section>

      <Section title="Chips, tags, segmented, toggle">
        <div className="flex flex-wrap gap-2">
          {EMOTION_ORDER.map((emotion) => (
            <Chip
              key={emotion}
              label={EMOTION_META[emotion].label}
              color={EMOTION_META[emotion].color}
              on={emotions.includes(emotion)}
              onToggle={() =>
                setEmotions((list) =>
                  list.includes(emotion) ? list.filter((e) => e !== emotion) : [...list, emotion],
                )
              }
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {EMOTION_ORDER.map((emotion) => (
            <EmotionTag key={emotion} emotion={emotion} />
          ))}
          <GlassPill className="h-6 px-2.5 text-small">AI dream image</GlassPill>
        </div>
        <FilterChips
          label="Categories"
          options={[
            { value: 'a', label: 'Popular' },
            { value: 'b', label: 'Love' },
            { value: 'c', label: 'Fear' },
          ]}
          value={category}
          onChange={setCategory}
        />
        <Segmented
          label="Recurrence"
          options={[
            { value: 'NEVER', label: 'Never' },
            { value: 'SOMETIMES', label: 'Sometimes' },
            { value: 'OFTEN', label: 'Often' },
          ]}
          value={recurrence}
          onChange={setRecurrence}
        />
        <div className="flex items-center gap-3">
          <Toggle label="Demo toggle" checked={on} onChange={setOn} />
          <CheckBadge />
          <CheckBadge size={38} />
          <Sparkle />
        </div>
      </Section>

      <Section title="Fields">
        <TextField label="Email" hideLabel placeholder="Your email" />
        <SearchField label="Search" placeholder="Search a symbol, e.g. teeth" />
        <TextArea rows={3} placeholder="Only you can see this" aria-label="Notes" />
      </Section>

      <Section title="Settings rows">
        <SettingsGroup>
          <SettingsToggleRow
            icon={<BellIcon size={20} />}
            title="Morning reminder"
            checked={on}
            onChange={setOn}
          />
          <SettingsNavRow
            icon={<ClockIcon size={20} />}
            title="Reminder time"
            value="7:30 AM"
            onClick={() => setSheet(true)}
          />
        </SettingsGroup>
      </Section>

      <Section title="Cards">
        <VoicePlayer
          text="Endless stairs in a familiar house."
          lens="PSYCHOLOGY"
          durationSeconds={72}
        />
        <GlassCard className="p-4">
          <button
            type="button"
            className="text-body-strong text-ink"
            onClick={() => setExpanded((e) => !e)}
          >
            Expandable text ({expanded ? 'collapse' : 'expand'})
          </button>
          <ExpandableText
            expanded={expanded}
            wrapperClassName="mt-2"
            className="text-body-sm text-ink-2"
            text={LIBRARY_SYMBOLS[0]?.description ?? ''}
          />
        </GlassCard>
        <div className="noscroll -mx-screen flex gap-2.5 overflow-x-auto px-screen pb-3">
          <SymbolCard
            symbol={{
              key: 'stairs',
              title: 'Staircase down',
              meaning: 'Progress you can’t see yet',
              icon: 'stairs',
            }}
          />
          <SymbolCard
            symbol={{
              key: 'house',
              title: 'Grandmother’s house',
              meaning: 'Roots and safety',
              icon: 'house',
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {LIBRARY_SYMBOLS.slice(0, 2).map((symbol) => (
            <SymbolTile key={symbol.id} symbol={symbol} />
          ))}
        </div>
        <Skeleton className="h-16" />
      </Section>

      <Section title="Overlays">
        <SecondaryButton onClick={() => setSheet(true)}>Open bottom sheet</SecondaryButton>
        <SecondaryButton onClick={() => setDialog(true)}>Open dialog</SecondaryButton>
        <SecondaryButton
          onClick={() =>
            toast.show({
              message: 'Set Spiritual as default?',
              action: { label: 'Set', onClick: () => undefined },
            })
          }
        >
          Show toast
        </SecondaryButton>
      </Section>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Default lens">
        <RadioCards label="Lens" options={LENS_OPTIONS} value={lens} onChange={setLens} />
      </BottomSheet>
      <ConfirmDialog
        open={dialog}
        title="Delete your account?"
        description="This can’t be undone."
        onCancel={() => setDialog(false)}
        actions={
          <>
            <TextLinkButton onClick={() => setDialog(false)}>Cancel</TextLinkButton>
            <TextLinkButton className="text-destructive" onClick={() => setDialog(false)}>
              Delete
            </TextLinkButton>
          </>
        }
      />
    </main>
  );
}
