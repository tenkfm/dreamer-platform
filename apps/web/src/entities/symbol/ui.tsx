import type { DreamSymbol, SymbolIcon, SymbolTile as SymbolTileData } from '@dreamer/shared/web';
import { Link } from 'react-router-dom';
import { paths } from '@/shared/config/paths';
import { cx } from '@/shared/lib/cx';
import { setNavDirection } from '@/shared/lib/navigation';
import {
  ClockIcon,
  DoorIcon,
  HeartIcon,
  HouseIcon,
  MoonIcon,
  PawIcon,
  PersonIcon,
  SparkleIcon,
  StairsIcon,
  WaterIcon,
  WingsIcon,
  type IconProps,
} from '@/shared/ui';

const GLYPHS: Record<SymbolIcon, (props: IconProps) => React.JSX.Element> = {
  stairs: StairsIcon,
  house: HouseIcon,
  person: PersonIcon,
  heart: HeartIcon,
  moon: MoonIcon,
  sparkle: SparkleIcon,
  water: WaterIcon,
  wings: WingsIcon,
  door: DoorIcon,
  paw: PawIcon,
  clock: ClockIcon,
};

export function SymbolGlyph({ icon, size = 18 }: { icon: SymbolIcon; size?: number }) {
  const Glyph = GLYPHS[icon] ?? SparkleIcon;
  return <Glyph size={size} />;
}

/** 150 px glass tile of a dream's key symbol (Interpretation). */
export function SymbolCard({ symbol }: { symbol: DreamSymbol }) {
  return (
    <div className="glass lift flex w-[150px] shrink-0 flex-col gap-2 rounded-option p-3.5">
      <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/70 text-icon">
        <SymbolGlyph icon={symbol.icon} />
      </span>
      <span className="text-body-strong text-ink">{symbol.title}</span>
      <span className="text-label text-ink-3">{symbol.meaning}</span>
    </div>
  );
}

/** Library grid tile: image on top, glass caption below. */
export function SymbolTile({ symbol, delay }: { symbol: SymbolTileData; delay?: number }) {
  return (
    <Link
      to={paths.symbol(symbol.id)}
      viewTransition
      onClick={() => setNavDirection('push')}
      className={cx(
        'glass press lift flex flex-col overflow-hidden rounded-card',
        delay !== undefined && 'e',
      )}
      style={delay !== undefined ? { animationDelay: `${delay}s` } : undefined}
    >
      <img src={symbol.imageUrl} alt="" loading="lazy" className="block h-24 w-full object-cover" />
      <span className="flex flex-col gap-0.5 px-3 pb-3 pt-2.5">
        <span className="text-body-strong text-ink">{symbol.title}</span>
        <span className="text-label text-ink-3">{symbol.meaning}</span>
      </span>
    </Link>
  );
}

/** Floating 84 x 94 thumbnail with a caption ("Dreamed about today" on Today). */
export function SymbolThumb({ symbol, index }: { symbol: SymbolTileData; index: number }) {
  return (
    <Link
      to={paths.symbol(symbol.id)}
      viewTransition
      onClick={() => setNavDirection('push')}
      className="press e flex w-[84px] shrink-0 flex-col items-center gap-2"
      style={{ animationDelay: `${1.25 + index * 0.08}s` }}
    >
      <img
        src={symbol.imageUrl}
        alt=""
        className="h-[94px] w-[84px] rounded-tile object-cover shadow-thumb"
        style={{
          animation: `floaty ${4 + (index % 4) * 0.6}s ease-in-out ${(index % 4) * 0.4}s infinite`,
        }}
      />
      <span className="whitespace-nowrap text-label font-medium text-ink">{symbol.title}</span>
    </Link>
  );
}
