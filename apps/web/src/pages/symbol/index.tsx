import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useSymbol } from '@/entities/symbol';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  ChevronLeftIcon,
  Enter,
  GlassCard,
  GlassIconButton,
  MicIcon,
  MoonIcon,
  PrimaryButton,
  Skeleton,
  Sparkle,
  StatusView,
} from '@/shared/ui';

/** Library symbol detail: image, meaning, a reflection prompt, and a way to tell your own dream. */
export function SymbolPage() {
  const { symbolId = '' } = useParams();
  const { data: symbol, isError } = useSymbol(symbolId);
  const go = useTransitionNavigate();
  useEffect(() => {
    if (symbolId) track('library_symbol_opened', { symbolId });
  }, [symbolId]);

  if (isError) {
    return (
      <StatusView
        glyph={<MoonIcon size={40} />}
        title="We couldn’t find this symbol"
        actions={<PrimaryButton to={paths.library}>Back to the library</PrimaryButton>}
      />
    );
  }

  return (
    <main className="relative mx-auto min-h-[100dvh] w-full max-w-app pb-10">
      <div className="relative h-[340px] overflow-hidden">
        {symbol ? (
          <img
            key={symbol.imageUrl}
            src={symbol.imageUrl}
            alt=""
            className="block h-full w-full animate-reveal object-cover"
          />
        ) : (
          <Skeleton className="h-full" radius={0} />
        )}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[200px] bg-[linear-gradient(180deg,rgb(238_244_251/0)_0%,rgb(241_245_250/0.7)_50%,var(--bg)_100%)]"
        />
        {symbol && (
          <Enter delay={0.3} className="absolute inset-x-screen bottom-1.5">
            <span className="text-overline uppercase text-overline">Dream symbol</span>
            <h1 className="mt-1 text-display text-ink">{symbol.title}</h1>
            <p className="mt-1 text-body text-ink-2">{symbol.meaning}</p>
          </Enter>
        )}
      </div>

      <div className="fixed inset-x-0 top-0 z-10 mx-auto flex w-full max-w-app px-screen pt-screen-top">
        <Enter delay={0.1}>
          <GlassIconButton
            label="Back"
            icon={<ChevronLeftIcon />}
            onClick={() => (window.history.length > 1 ? go(-1, 'back') : go(paths.library, 'back'))}
          />
        </Enter>
      </div>

      {symbol && (
        <div className="flex flex-col gap-[22px] px-screen pt-[22px]">
          <Enter delay={0.45}>
            <GlassCard radius={26} className="p-[18px]">
              <p className="text-body-long text-ink">{symbol.description}</p>
            </GlassCard>
          </Enter>
          <Enter delay={0.6}>
            <GlassCard
              as="section"
              aria-label="Ask yourself"
              className="relative py-[18px] pl-11 pr-[18px]"
            >
              <Sparkle size={18} className="absolute left-[15px] top-[17px]" />
              <span className="block text-overline uppercase text-overline">Ask yourself</span>
              <p className="mt-2 text-body-relaxed text-ink">{symbol.question}</p>
            </GlassCard>
          </Enter>
          <Enter delay={0.75}>
            <PrimaryButton to={paths.record} icon={<MicIcon size={20} />}>
              Tell your own dream
            </PrimaryButton>
          </Enter>
          <p className="text-center text-label text-ink-3">
            Dreamer offers reflection, not medical advice.
          </p>
        </div>
      )}
    </main>
  );
}
