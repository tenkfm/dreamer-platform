import { Navigate, useNavigate } from 'react-router-dom';
import { dreamDraftStore } from '@/entities/dream';
import { DreamDetailsForm, useSubmitDream } from '@/features/dream-details';
import { paths } from '@/shared/config/paths';
import { Sheet } from '@/shared/ui';

/** 09 Details - the transcript dimmed on the sky, and the details sheet. */
export function DetailsPage() {
  const transcript = dreamDraftStore.use((s) => s.transcript);
  const submit = useSubmitDream();
  const navigate = useNavigate();

  if (!transcript) return <Navigate to={paths.record} replace />;

  return (
    <div className="relative mx-auto min-h-[100dvh] w-full max-w-app">
      <p className="sky-text mx-7 line-clamp-2 pt-[150px] text-center text-transcript opacity-85">
        {transcript}
      </p>
      <div aria-hidden className="fixed inset-0 z-20 animate-fade-in bg-dim/[0.18]" />
      <Sheet label="A few details">
        <DreamDetailsForm
          submitting={submit.isPending}
          onSubmit={(details) =>
            submit.mutate(details, {
              onSuccess: (draftId) => navigate(paths.analysis(draftId), { replace: true }),
            })
          }
        />
        {submit.isError && (
          <p role="alert" className="-mt-2 text-center text-label text-destructive">
            We couldn’t send your dream. Please try again.
          </p>
        )}
      </Sheet>
    </div>
  );
}
