/** Saves a file from a URL through a temporary link (works for same-origin and blob URLs). */
export function downloadUrl(url: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Shares an image through the Web Share API (level 2, with the file) where the
 * device supports it, and downloads it otherwise (docs/03, web replacements).
 */
export async function shareImage({
  url,
  fileName,
  title,
}: {
  url: string;
  fileName: string;
  title: string;
}): Promise<ShareOutcome> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
    const objectUrl = URL.createObjectURL(blob);
    downloadUrl(objectUrl, fileName);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return 'downloaded';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    downloadUrl(url, fileName);
    return 'downloaded';
  }
}
