import { useState } from 'react';
import { otherLenses, type Lens } from '@dreamer/shared/web';
import { lensTitle } from '@/entities/lens';
import { useUpdateProfile } from '@/entities/user';
import { track } from '@/shared/lib/analytics';
import { useToast } from '@/shared/ui';

/**
 * Which lens is the main interpretation on this screen. Starts at the user's
 * default; "Make this my main lens" promotes another one here and offers to
 * make it the default everywhere (docs/03, Interpretation).
 */
export function useMainLens(preferred: Lens | undefined) {
  // Follows the default (which arrives with the profile) until a lens is promoted here.
  const [promoted, setPromoted] = useState<Lens | null>(null);
  const main: Lens = promoted ?? preferred ?? 'PSYCHOLOGY';
  const update = useUpdateProfile();
  const toast = useToast();

  const promote = (lens: Lens) => {
    track('lens_promoted', { from: main, to: lens });
    setPromoted(lens);
    if (lens !== preferred) {
      toast.show({
        message: `Set ${lensTitle(lens)} as default?`,
        action: { label: 'Set', onClick: () => update.mutate({ preferredLens: lens }) },
      });
    }
  };

  return { main, alternatives: otherLenses(main), promote };
}
