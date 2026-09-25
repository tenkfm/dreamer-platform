import { useState } from 'react';
import { PLANS } from '@dreamer/shared/web';
import { lensTitle } from '@/entities/lens';
import { useSubscription } from '@/entities/subscription';
import { useProfile, useUpdateProfile } from '@/entities/user';
import { useSignOut } from '@/features/auth';
import { useOpenBillingPortal, useRestorePurchases } from '@/features/billing';
import { DeleteAccountButton, LensPickerSheet, ReminderTimeSheet } from '@/features/settings';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { formatTimeOfDay } from '@/shared/lib/format';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  BellIcon,
  CardIcon,
  ChevronLeftIcon,
  ClockIcon,
  DocumentIcon,
  Enter,
  GlassIconButton,
  HelpIcon,
  MoonIcon,
  RestoreIcon,
  Screen,
  ScreenHeader,
  SettingsGroup,
  SettingsNavRow,
  SettingsToggleRow,
  ShieldIcon,
  Skeleton,
  SkyTitle,
  SparkleIcon,
  TextLinkButton,
  useToast,
} from '@/shared/ui';

type Sheet = 'lens' | 'time' | null;

/**
 * 14 Settings. Bound to the profile; "Lock journal with Face ID" is left out
 * on the web (docs/03).
 */
export function SettingsPage() {
  const { data: profile } = useProfile();
  const { data: subscription } = useSubscription();
  const update = useUpdateProfile();
  const portal = useOpenBillingPortal();
  const restore = useRestorePurchases();
  const signOut = useSignOut();
  const toast = useToast();
  const go = useTransitionNavigate();
  const [sheet, setSheet] = useState<Sheet>(null);

  const planTitle = subscription?.plan ? PLANS[subscription.plan].title : 'None';

  return (
    <Screen className="pb-10">
      <ScreenHeader
        left={
          <GlassIconButton
            label="Back"
            icon={<ChevronLeftIcon />}
            onClick={() => go(paths.today, 'back')}
          />
        }
        center={<SkyTitle>Settings</SkyTitle>}
      />
      <div className="mt-[50px] flex flex-col gap-4 px-screen">
        {profile ? (
          <Enter delay={0.25}>
            <SettingsGroup>
              <SettingsToggleRow
                icon={<BellIcon size={20} />}
                title="Morning reminder"
                checked={profile.reminderOn}
                onChange={(reminderOn) => update.mutate({ reminderOn })}
              />
              <SettingsNavRow
                icon={<ClockIcon size={20} />}
                title="Reminder time"
                value={formatTimeOfDay(profile.reminderTime)}
                onClick={() => setSheet('time')}
              />
              <SettingsNavRow
                icon={<SparkleIcon size={20} />}
                title="Default lens"
                value={lensTitle(profile.preferredLens)}
                onClick={() => setSheet('lens')}
              />
              <SettingsToggleRow
                icon={<MoonIcon size={20} />}
                title="Night mode after 9 PM"
                checked={profile.nightMode}
                onChange={(nightMode) => update.mutate({ nightMode })}
              />
            </SettingsGroup>
          </Enter>
        ) : (
          <Skeleton className="h-[218px]" radius={24} />
        )}

        <Enter delay={0.4}>
          <SettingsGroup>
            <SettingsNavRow
              icon={<CardIcon size={20} />}
              title="Subscription"
              value={planTitle}
              busy={portal.isPending}
              onClick={() => portal.mutate()}
            />
            <SettingsNavRow
              icon={<RestoreIcon size={20} />}
              title="Restore purchases"
              busy={restore.isPending}
              onClick={() =>
                restore.mutate(undefined, {
                  onSuccess: (active) =>
                    toast.show({
                      message: active
                        ? 'Your subscription is active'
                        : 'We couldn’t find a subscription for this account',
                    }),
                })
              }
            />
            <SettingsNavRow
              icon={<ShieldIcon size={20} />}
              title="Privacy policy"
              to={paths.privacy}
            />
            <SettingsNavRow
              icon={<DocumentIcon size={20} />}
              title="Terms of use"
              to={paths.terms}
            />
            <SettingsNavRow
              icon={<HelpIcon size={20} />}
              title="Contact support"
              href={`mailto:${env.supportEmail}`}
            />
          </SettingsGroup>
        </Enter>

        <Enter delay={0.55} className="flex flex-col">
          <TextLinkButton
            loading={signOut.isPending}
            onClick={() =>
              signOut.mutate(undefined, { onSuccess: () => go(paths.welcome, 'fade') })
            }
          >
            Sign out
          </TextLinkButton>
          <DeleteAccountButton onDeleted={() => go(paths.welcome, 'fade')} />
        </Enter>
      </div>

      {profile && (
        <>
          <LensPickerSheet
            open={sheet === 'lens'}
            value={profile.preferredLens}
            onClose={() => setSheet(null)}
            onChange={(preferredLens) => update.mutate({ preferredLens })}
          />
          <ReminderTimeSheet
            open={sheet === 'time'}
            value={profile.reminderTime}
            onClose={() => setSheet(null)}
            onSave={(reminderTime) => update.mutate({ reminderTime })}
          />
        </>
      )}
    </Screen>
  );
}
