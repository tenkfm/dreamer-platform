import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import type { AuthMode } from '@/data';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import {
  Enter,
  GoogleIcon,
  MailIcon,
  Orb,
  PrimaryButton,
  SecondaryButton,
  TextField,
  TextLinkButton,
} from '@/shared/ui';
import { useGoogleSignIn, useRequestMagicLink } from './model';

const EmailSchema = z.string().trim().email();
const RESEND_COOLDOWN_S = 30;

const COPY: Record<
  AuthMode,
  { title: string; subtitle: string; switchLabel: string; switchTo: AuthMode }
> = {
  signup: {
    title: 'Save your dreams',
    subtitle: 'Create your account to keep your journal.',
    switchLabel: 'I already have an account',
    switchTo: 'signin',
  },
  signin: {
    title: 'Welcome back',
    subtitle: 'Sign in to open your journal.',
    switchLabel: 'Create an account',
    switchTo: 'signup',
  },
};

/** Seconds left of a `seconds`-long cooldown that started at `startedAt` (ms), ticking twice a second. */
function useCooldown(seconds: number, startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [startedAt]);
  if (startedAt === null) return 0;
  return Math.min(seconds, Math.max(0, seconds - Math.floor((now - startedAt) / 1000)));
}

/**
 * The account step of the funnel (not in the design - built from the design
 * system, docs/01): email magic link or Google, then "Check your inbox".
 */
export function AccountForm({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const request = useRequestMagicLink(mode);
  const google = useGoogleSignIn(mode);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resends, setResends] = useState(0);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const cooldown = useCooldown(RESEND_COOLDOWN_S, sentAt);
  const copy = COPY[mode];

  const send = async (address: string) => {
    try {
      await request.mutateAsync(address);
      setSentTo(address.trim());
      setSentAt(Date.now());
    } catch {
      setError('We could not send the link. Check your connection and try again.');
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = EmailSchema.safeParse(email);
    if (!parsed.success) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    void send(parsed.data);
  };

  if (sentTo) {
    return (
      <div className="flex flex-1 flex-col items-center">
        <div className="flex flex-1 items-center">
          <Enter delay={0.1}>
            <Orb frame={170} orb={98} glyph={<MailIcon size={40} strokeWidth={1.7} />} />
          </Enter>
        </div>
        <Enter delay={0.25} className="text-center">
          <h1 className="text-display text-ink">Check your inbox</h1>
          <p className="mt-2.5 text-body-relaxed text-ink-2" aria-live="polite">
            We sent a sign-in link to <span className="font-medium text-ink">{sentTo}</span>. Open
            it on this device to continue.
          </p>
        </Enter>
        <Enter delay={0.4} className="mt-8 flex w-full flex-col gap-2">
          {env.dataSource === 'mock' && (
            <PrimaryButton to={`${paths.authCallback}?mode=${mode}&token=demo`}>
              Open the link (demo)
            </PrimaryButton>
          )}
          <TextLinkButton
            disabled={cooldown > 0 || request.isPending}
            onClick={() => {
              setResends((n) => n + 1);
              void send(sentTo);
            }}
          >
            {cooldown > 0
              ? `Resend in 0:${String(cooldown).padStart(2, '0')}`
              : resends
                ? 'Resend again'
                : 'Resend'}
          </TextLinkButton>
          <TextLinkButton onClick={() => setSentTo(null)}>Use a different email</TextLinkButton>
        </Enter>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 items-center justify-center py-6">
        <Enter delay={0.2}>
          <Orb frame={150} orb={92} glyph={<MailIcon size={36} strokeWidth={1.7} />} />
        </Enter>
      </div>
      <Enter delay={0.35} className="text-center">
        <h1 className="text-display text-ink">{copy.title}</h1>
        <p className="mt-2.5 text-body-relaxed text-ink-2">{copy.subtitle}</p>
      </Enter>
      <Enter delay={0.5} className="mt-6">
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-2.5">
          <TextField
            label="Email"
            hideLabel
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Your email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
            }}
            error={error}
          />
          <PrimaryButton type="submit" loading={request.isPending}>
            Continue with email
          </PrimaryButton>
        </form>
        <div className="my-3 flex items-center gap-3 text-label text-ink-3" aria-hidden>
          <span className="h-px flex-1 bg-line/20" />
          or
          <span className="h-px flex-1 bg-line/20" />
        </div>
        <SecondaryButton icon={<GoogleIcon />} onClick={() => google((to) => navigate(to))}>
          Continue with Google
        </SecondaryButton>
      </Enter>
      <Enter delay={0.65} className="mt-3 flex flex-col items-center gap-1">
        <p className="px-4 text-center text-label text-ink-3">
          By continuing you agree to our{' '}
          <Link to={paths.terms} className="underline underline-offset-2">
            Terms
          </Link>{' '}
          and{' '}
          <Link to={paths.privacy} className="underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
        <TextLinkButton to={paths.account(copy.switchTo)} linkProps={{ replace: true }}>
          {copy.switchLabel}
        </TextLinkButton>
      </Enter>
    </div>
  );
}
