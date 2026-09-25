/* eslint-disable react-refresh/only-export-components -- icons are built by small factories the rule cannot see through */
import type { ReactNode, SVGProps } from 'react';

/*
  Icon set lifted from reference-html: 24 grid, round caps and joins, stroke
  1.7-2, colour from `currentColor`. Decorative by default (aria-hidden) - the
  control around an icon carries the accessible name.
*/

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  size?: number;
  strokeWidth?: number;
};

function stroked(paths: ReactNode, defaultStroke = 1.7) {
  function StrokeIcon({ size = 22, strokeWidth = defaultStroke, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
        className="shrink-0"
        {...rest}
      >
        {paths}
      </svg>
    );
  }
  return StrokeIcon;
}

function filled(paths: ReactNode) {
  function FillIcon({ size = 22, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
        focusable="false"
        className="shrink-0"
        {...rest}
      >
        {paths}
      </svg>
    );
  }
  return FillIcon;
}

/** The 4-point star used for sparkles (peach accent, analysis twinkles). */
export const STAR_PATH = 'M12 2l1.9 7.1L21 12l-7.1 1.9L12 21l-1.9-7.1L3 12l7.1-2.9z';
const SPARKLE_PATH = 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z';
const HOME_PATH = 'M4 11l8-6.5 8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z';

// ---------- Navigation ----------
export const ChevronLeftIcon = stroked(<path d="M15 5l-7 7 7 7" />);
export const ChevronRightIcon = stroked(<path d="M9 5l7 7-7 7" />);
export const ChevronDownIcon = stroked(<path d="M6 9l6 6 6-6" />, 1.8);
export const CloseIcon = stroked(<path d="M6 6l12 12M18 6L6 18" />);
export const SearchIcon = stroked(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4 4" />
  </>,
);
export const SettingsIcon = stroked(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </>,
);

// ---------- Tabs ----------
export const HomeIcon = stroked(<path d={HOME_PATH} />);
export const JournalIcon = stroked(
  <>
    <path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z" />
    <path d="M6 18a2 2 0 0 1 2-2h10M10 8h5" />
  </>,
);
export const LibraryIcon = stroked(
  <>
    <rect x="4" y="4" width="7" height="7" rx="2" />
    <rect x="13" y="4" width="7" height="7" rx="2" />
    <rect x="4" y="13" width="7" height="7" rx="2" />
    <rect x="13" y="13" width="7" height="7" rx="2" />
  </>,
);

// ---------- Glyphs and actions ----------
export const MicIcon = stroked(
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </>,
  1.9,
);
export const MoonIcon = stroked(<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z" />);
export const SparkleIcon = stroked(<path d={SPARKLE_PATH} />);
export const StarIcon = filled(<path d={STAR_PATH} />);
export const CheckIcon = stroked(<path d="M5 12.5l4.5 4.5L19 7.5" />, 2);
export const KeyboardIcon = stroked(
  <>
    <rect x="3" y="6" width="18" height="12" rx="3" />
    <path d="M7 10h1M11 10h1M15 10h1M7 14h10" />
  </>,
);
export const DownloadIcon = stroked(<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" />);
export const ShareIcon = stroked(
  <path d="M12 4v11M7.5 8.5L12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />,
);
export const PlayIcon = filled(
  <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5z" />,
);
export const PauseIcon = filled(
  <>
    <rect x="7" y="5" width="3.5" height="14" rx="1.2" />
    <rect x="13.5" y="5" width="3.5" height="14" rx="1.2" />
  </>,
);
export const HeadphonesIcon = stroked(
  <>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="3.5" y="14" width="4" height="6" rx="1.5" />
    <rect x="16.5" y="14" width="4" height="6" rx="1.5" />
  </>,
  1.8,
);
export const MailIcon = stroked(
  <>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M4 7.5l8 6 8-6" />
  </>,
);
export const SignOutIcon = stroked(
  <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />,
);

// ---------- Settings rows ----------
export const BellIcon = stroked(
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
  </>,
);
export const ClockIcon = stroked(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </>,
);
export const LockIcon = stroked(
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
export const CardIcon = stroked(
  <>
    <rect x="3" y="5.5" width="18" height="13" rx="3" />
    <path d="M3 10h18" />
  </>,
);
export const RestoreIcon = stroked(<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />);
export const ShieldIcon = stroked(<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />);
export const DocumentIcon = stroked(
  <>
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 12h5M10 16h5" />
  </>,
);
export const HelpIcon = stroked(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 17h.01" />
  </>,
);

// ---------- Symbols ----------
export const StairsIcon = stroked(<path d="M4 20h4v-4h4v-4h4V8h4" />);
export const HouseIcon = stroked(<path d={HOME_PATH} />);
export const PersonIcon = stroked(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </>,
);
export const HeartIcon = stroked(
  <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
);
export const WaterIcon = stroked(
  <path d="M3 10c2 0 2.5-1.5 4.5-1.5S10 10 12 10s2.5-1.5 4.5-1.5S19 10 21 10M3 15.5c2 0 2.5-1.5 4.5-1.5s2.5 1.5 4.5 1.5 2.5-1.5 4.5-1.5 2.5 1.5 4.5 1.5" />,
);
export const WingsIcon = stroked(
  <path d="M3 11c3-3.5 6-3.5 9 1 3-4.5 6-4.5 9-1M8 16c1.5-1 2.8-1 4 .5 1.2-1.5 2.5-1.5 4-.5" />,
);
export const DoorIcon = stroked(
  <>
    <path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16" />
    <path d="M14.5 12.5h.01" />
  </>,
);
export const PawIcon = stroked(
  <>
    <path d="M12 13c-2.8 0-5 2.6-5 4.8 0 1.4 1.1 2.2 2.4 2.2.9 0 1.6-.5 2.6-.5s1.7.5 2.6.5c1.3 0 2.4-.8 2.4-2.2 0-2.2-2.2-4.8-5-4.8z" />
    <circle cx="6" cy="10" r="1.6" />
    <circle cx="9.5" cy="6" r="1.6" />
    <circle cx="14.5" cy="6" r="1.6" />
    <circle cx="18" cy="10" r="1.6" />
  </>,
);

/** Google "G" in its brand colours (the only multi-colour mark in the app). */
export function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"
      />
    </svg>
  );
}
