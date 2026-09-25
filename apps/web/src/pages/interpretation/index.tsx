import { useEffect, useRef } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import type { Dream, Interpretation } from '@dreamer/shared/web';
import { DREAM_IMAGE_PLACEHOLDER, useDream } from '@/entities/dream';
import { EmotionTag } from '@/entities/emotion';
import { SymbolCard } from '@/entities/symbol';
import { useProfile } from '@/entities/user';
import { DreamNotesField } from '@/features/dream-notes';
import { useDreamImageActions } from '@/features/dream-share';
import { useMainLens } from '@/features/lens-switch';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { formatMoment } from '@/shared/lib/format';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  ChevronLeftIcon,
  DownloadIcon,
  Enter,
  GlassCard,
  GlassIconButton,
  GlassPill,
  MoonIcon,
  PrimaryButton,
  SectionHeader,
  ShareIcon,
  Skeleton,
  Sparkle,
  StatusView,
} from '@/shared/ui';
import { MainInterpretationCard, OtherPerspectives } from '@/widgets/lens-cards';

function Hero({ dream }: { dream: Dream }) {
  return (
    <div className="relative h-[380px] overflow-hidden">
      {/* Keyed by the image: when the generated image replaces the placeholder, the reveal runs again. */}
      <img
        key={dream.imageUrl ?? 'placeholder'}
        src={dream.imageUrl ?? DREAM_IMAGE_PLACEHOLDER}
        alt={dream.imageUrl ? `AI-generated image of the dream “${dream.title}”` : ''}
        className="block h-full w-full animate-reveal object-cover object-[50%_30%]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[200px] bg-[linear-gradient(180deg,rgb(238_244_251/0)_0%,rgb(241_245_250/0.7)_50%,var(--bg)_100%)]"
      />
      {dream.imageUrl && (
        <Enter delay={0.6} className="absolute right-screen top-[calc(var(--screen-top)+60px)]">
          <GlassPill className="h-6 px-2.5 text-small font-medium">AI dream image</GlassPill>
        </Enter>
      )}
      <Enter delay={0.3} className="absolute inset-x-screen bottom-1.5">
        <span className="text-secondary text-ink-3">{formatMoment(new Date(dream.createdAt))}</span>
        {/* 4 px of slack into the margin: the design fits its title in one line by a hair. */}
        <h1 className="-mr-1 mb-2.5 mt-1 text-display text-ink">{dream.title}</h1>
        <div className="flex flex-wrap gap-2">
          {dream.emotions.map((emotion) => (
            <EmotionTag key={emotion} emotion={emotion} size="md" />
          ))}
        </div>
      </Enter>
    </div>
  );
}

function InterpretationBody({
  dream,
  interpretation,
}: {
  dream: Dream;
  interpretation: Interpretation;
}) {
  const { data: profile } = useProfile();
  const lens = useMainLens(profile?.preferredLens);
  const image = useDreamImageActions(dream);
  const viewed = useRef(false);

  useEffect(() => {
    if (viewed.current || !profile) return;
    viewed.current = true;
    track('interpretation_viewed', { lens: lens.main });
  }, [profile, lens.main]);

  return (
    <div className="flex flex-col gap-[22px] px-screen pb-10 pt-[22px]">
      <Enter delay={0.5} className="flex flex-col gap-3">
        <SectionHeader title="Key symbols" />
        <div className="noscroll -mx-screen flex gap-2.5 overflow-x-auto px-screen pb-3 pt-0.5">
          {interpretation.symbols.map((symbol) => (
            <SymbolCard key={symbol.key + symbol.title} symbol={symbol} />
          ))}
        </div>
      </Enter>

      <Enter delay={0.65}>
        <MainInterpretationCard lens={lens.main} interpretation={interpretation} />
      </Enter>

      <Enter delay={0.75}>
        <OtherPerspectives
          lenses={lens.alternatives}
          interpretation={interpretation}
          onPromote={lens.promote}
        />
      </Enter>

      <Enter delay={0.8}>
        <GlassCard
          as="section"
          aria-label="For you, right now"
          className="relative py-[18px] pl-11 pr-[18px]"
        >
          <Sparkle size={18} className="absolute left-[15px] top-[17px]" />
          <span className="block text-overline uppercase text-overline">For you, right now</span>
          <p className="mt-2 text-body-relaxed text-ink">{interpretation.forYou}</p>
        </GlassCard>
      </Enter>

      <Enter delay={0.9}>
        <DreamNotesField dream={dream} />
      </Enter>

      <Enter delay={1}>
        <PrimaryButton
          icon={<ShareIcon size={20} strokeWidth={1.9} />}
          loading={image.sharing}
          onClick={image.share}
        >
          Share my dream image
        </PrimaryButton>
      </Enter>
      <p className="text-center text-label text-ink-3">
        Dreamer offers reflection, not medical advice.
      </p>
    </div>
  );
}

/** 11 Interpretation - one scrolling page under three fixed header buttons. */
export function InterpretationPage() {
  const { dreamId = '' } = useParams();
  const { data: dream, isError, isPending } = useDream(dreamId);
  const go = useTransitionNavigate();
  const image = useDreamImageActions(dream ?? { title: 'dream', imageUrl: null });
  const back = () => (window.history.length > 1 ? go(-1, 'back') : go(paths.journal, 'back'));

  if (isError) {
    return (
      <StatusView
        glyph={<MoonIcon size={40} />}
        title="We couldn’t find this dream"
        description="It may have been deleted, or the link is not quite right."
        actions={<PrimaryButton to={paths.journal}>Open my journal</PrimaryButton>}
      />
    );
  }
  if (dream?.status === 'ANALYZING') return <Navigate to={paths.analysis(dream.id)} replace />;

  return (
    <main className="relative mx-auto min-h-[100dvh] w-full max-w-app">
      {isPending || !dream ? (
        <div className="flex flex-col gap-[22px]">
          <Skeleton className="h-[380px]" radius={0} />
          <div className="flex flex-col gap-4 px-screen">
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[260px]" radius={26} />
          </div>
        </div>
      ) : (
        <>
          <Hero dream={dream} />
          {dream.interpretation ? (
            <InterpretationBody dream={dream} interpretation={dream.interpretation} />
          ) : (
            <p className="px-screen py-10 text-center text-body text-ink-2">
              This dream has no interpretation yet.
            </p>
          )}
        </>
      )}

      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 mx-auto flex w-full max-w-app items-center justify-between px-screen pt-screen-top">
        <Enter delay={0.1} className="pointer-events-auto">
          <GlassIconButton label="Back" icon={<ChevronLeftIcon />} onClick={back} />
        </Enter>
        {dream && (
          <Enter delay={0.1} className="pointer-events-auto flex gap-2.5">
            <GlassIconButton
              label="Save image"
              icon={<DownloadIcon size={20} />}
              onClick={image.save}
            />
            <GlassIconButton label="Share" icon={<ShareIcon size={20} />} onClick={image.share} />
          </Enter>
        )}
      </div>
    </main>
  );
}
