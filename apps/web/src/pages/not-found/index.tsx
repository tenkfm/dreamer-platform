import { paths } from '@/shared/config/paths';
import { MoonIcon, PrimaryButton, StatusView } from '@/shared/ui';

export function NotFoundPage() {
  return (
    <StatusView
      glyph={<MoonIcon size={40} />}
      title="This page drifted away"
      description="The link may be old, or it was only a dream."
      actions={<PrimaryButton to={paths.root}>Back to Dreamer</PrimaryButton>}
    />
  );
}

/** Route error boundary: something broke while rendering. */
export function ErrorPage() {
  return (
    <StatusView
      glyph={<MoonIcon size={40} />}
      title="Something went wrong"
      description="Please reload the page. Your dreams are safe."
      actions={<PrimaryButton onClick={() => window.location.reload()}>Reload</PrimaryButton>}
    />
  );
}
