import { useMutation } from '@tanstack/react-query';
import type { Dream } from '@dreamer/shared/web';
import { DREAM_IMAGE_PLACEHOLDER } from '@/entities/dream';
import { track } from '@/shared/lib/analytics';
import { downloadUrl, shareImage } from '@/shared/lib/share';
import { useToast } from '@/shared/ui';

function fileNameOf(dream: Pick<Dream, 'title'>): string {
  const slug = dream.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `dreamer-${slug || 'dream'}.webp`;
}

/** "Share my dream image" (Web Share with the file, else download) and "Save image". */
export function useDreamImageActions(dream: Pick<Dream, 'title' | 'imageUrl'>) {
  const toast = useToast();
  const url = dream.imageUrl ?? DREAM_IMAGE_PLACEHOLDER;
  const fileName = fileNameOf(dream);

  const share = useMutation({
    mutationFn: () => shareImage({ url, fileName, title: dream.title }),
    onSuccess: (outcome) => {
      if (outcome === 'cancelled') return;
      track('dream_shared', { outcome });
      if (outcome === 'downloaded') toast.show({ message: 'Image saved to your downloads' });
    },
  });

  const save = () => {
    downloadUrl(url, fileName);
    toast.show({ message: 'Image saved to your downloads' });
  };

  return { share: () => share.mutate(), sharing: share.isPending, save };
}
