import { useState } from 'react';
import type { DreamDetails, Emotion, Recurrence } from '@dreamer/shared/web';
import { EMOTION_META, EMOTION_ORDER } from '@/entities/emotion';
import {
  Chip,
  PersonIcon,
  PrimaryButton,
  Segmented,
  SparkleIcon,
  TextLinkButton,
  Toggle,
  type SegmentOption,
} from '@/shared/ui';

const RECURRENCE_OPTIONS: SegmentOption<Recurrence>[] = [
  { value: 'NEVER', label: 'Never' },
  { value: 'SOMETIMES', label: 'Sometimes' },
  { value: 'OFTEN', label: 'Often' },
];

/** Design defaults: Anxiety + Confusion, "Sometimes", someone specific on. */
const DEFAULTS: DreamDetails = {
  emotions: ['ANXIETY', 'CONFUSION'],
  recurrence: 'SOMETIMES',
  someoneSpecific: true,
};

/** The "A few details" form of the Details sheet. `null` details = Skip. */
export function DreamDetailsForm({
  submitting,
  onSubmit,
}: {
  submitting: boolean;
  onSubmit: (details: DreamDetails | null) => void;
}) {
  const [emotions, setEmotions] = useState<Emotion[]>(DEFAULTS.emotions);
  const [recurrence, setRecurrence] = useState<Recurrence>(DEFAULTS.recurrence);
  const [someone, setSomeone] = useState(DEFAULTS.someoneSpecific);

  const toggle = (emotion: Emotion) =>
    setEmotions((current) =>
      current.includes(emotion) ? current.filter((e) => e !== emotion) : [...current, emotion],
    );

  return (
    <>
      <div>
        <h1 className="text-title text-ink">A few details</h1>
        <p className="mt-1 text-body text-ink-2">They make your interpretation more personal.</p>
      </div>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-body-strong text-ink">How did it feel?</legend>
        <div className="flex flex-wrap gap-2">
          {EMOTION_ORDER.map((emotion) => (
            <Chip
              key={emotion}
              label={EMOTION_META[emotion].label}
              color={EMOTION_META[emotion].color}
              on={emotions.includes(emotion)}
              onToggle={() => toggle(emotion)}
            />
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2.5">
        <span id="recurrence-label" className="text-body-strong text-ink">
          Have you had this dream before?
        </span>
        <Segmented
          label="Have you had this dream before?"
          options={RECURRENCE_OPTIONS}
          value={recurrence}
          onChange={setRecurrence}
        />
      </div>

      <div className="flex items-center gap-3 rounded-field bg-white/70 px-3.5 py-3 text-icon">
        <PersonIcon size={20} />
        <span className="flex-1 text-body text-ink">Someone specific was in it</span>
        <Toggle label="Someone specific was in it" checked={someone} onChange={setSomeone} />
      </div>

      <div className="flex flex-col gap-1">
        <PrimaryButton
          icon={<SparkleIcon size={20} strokeWidth={1.9} />}
          loading={submitting}
          onClick={() => onSubmit({ emotions, recurrence, someoneSpecific: someone })}
        >
          Interpret my dream
        </PrimaryButton>
        <TextLinkButton disabled={submitting} onClick={() => onSubmit(null)}>
          Skip
        </TextLinkButton>
      </div>
    </>
  );
}
