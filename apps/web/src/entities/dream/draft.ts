import { createPersistedStore } from '@/shared/lib/persisted-store';

/**
 * The dream being told, between Record and Details. Session storage: it
 * survives a reload of the flow but not a new tab or tomorrow morning.
 */
export const dreamDraftStore = createPersistedStore<{
  transcript: string;
  recordingId: string | null;
  seconds: number;
}>('dreamer.dream-draft.v1', { transcript: '', recordingId: null, seconds: 0 }, 'session');
