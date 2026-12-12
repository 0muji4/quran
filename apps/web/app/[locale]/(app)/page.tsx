import { Suspense } from 'react';
import { fetchSuggestionFromBff, fetchSurahs } from '../../actions';
import { LibraryClient } from './library/LibraryClient';
import { CompletionToast } from './library/CompletionToast';
import type { BffSuggestionResponse } from '../../lib/classify';
import type { SurahSummary } from '../../lib/types';

export default async function HomePage() {
  // A failed fetch still returns 200 with an error state: e2e bring-up expects
  // `/` to be reachable before migrations run.
  let surahs: SurahSummary[] = [];
  let loadError = false;
  try {
    surahs = await fetchSurahs();
  } catch {
    loadError = true;
  }

  // The action returns null on 401 and network errors.
  let suggestion: BffSuggestionResponse | null;
  try {
    suggestion = await fetchSuggestionFromBff();
  } catch {
    suggestion = null;
  }

  return (
    <>
      <LibraryClient surahs={surahs} suggestion={suggestion} loadError={loadError} />
      {/* So useSearchParams in the toast does not make the whole page client-rendered. */}
      <Suspense fallback={null}>
        <CompletionToast />
      </Suspense>
    </>
  );
}
