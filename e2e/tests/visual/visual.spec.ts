import { expect, test, type Page } from '@playwright/test';

/**
 * Regenerate the baselines on Linux Chromium per README.md when a rendering
 * change is intended.
 */

const VIEWPORT = { width: 1280, height: 720 };

const SEEDED_LAST_PRACTICED = {
  surahId: '1',
  ayahNumber: 3,
  surahNameEn: 'Al-Fatihah',
  surahNameAr: 'الفاتحة',
  ayahCount: 7,
  practicedAt: '2026-05-08T10:00:00.000Z'
};

const SEEDED_ATTEMPTS = [
  {
    id: 'visual-1',
    surahId: '1',
    surahNameEn: 'Al-Fatihah',
    ayahNumber: 1,
    score: 92,
    jobId: 'visual-1',
    createdAt: '2026-05-08T10:00:00.000Z',
    status: 'COMPLETED' as const,
    durationMs: 4200
  },
  {
    id: 'visual-2',
    surahId: '1',
    surahNameEn: 'Al-Fatihah',
    ayahNumber: 2,
    score: 78,
    jobId: 'visual-2',
    createdAt: '2026-05-08T09:50:00.000Z',
    status: 'COMPLETED' as const,
    durationMs: 5100
  },
  {
    id: 'visual-3',
    surahId: '1',
    surahNameEn: 'Al-Fatihah',
    ayahNumber: 3,
    score: null,
    jobId: 'visual-3',
    createdAt: '2026-05-08T09:30:00.000Z',
    status: 'FAILED' as const
  }
];

/**
 * Freeze every well-known source of pixel drift before snapshotting:
 * disable animations via `prefers-reduced-motion`, wait for web fonts
 * to finish loading, and yield long enough for layout to settle.
 */
const stableSnapshot = async (page: Page): Promise<void> => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(120);
};

/**
 * Wait until the teacher recitation's metadata has loaded on the practice
 * page. Until then the play button is disabled and the time reads 0:00 / 0:00,
 * so a capture taken earlier would depend on network timing.
 */
const teacherAudioReady = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => {
    const audio = document.querySelector('audio');
    return audio !== null && audio.readyState >= 1 && audio.duration > 0;
  });
};

test.use({ viewport: VIEWPORT });

test.describe('visual regression — desktop 1280x720', () => {
  test.skip('library landing with seeded Continue card (signed-in path)', async ({
    page,
    context
  }) => {
    // Skipped until a signed-in fixture exists: Continue and History are
    // account-scoped.
    await context.addInitScript((seed) => {
      window.localStorage.setItem('tilawah:last-practiced', JSON.stringify(seed));
    }, SEEDED_LAST_PRACTICED);

    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('library-with-continue.png', {
      fullPage: true,
      maxDiffPixels: 200
    });
  });

  // Signed out: no session is seeded, so the first card offers to start.
  // Captured at the window's height; the list below it is every surah.
  test('library landing for a guest', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('library.png', { maxDiffPixels: 200 });
  });

  // The library follows the system colour scheme and the window size class.
  test('library landing for a guest in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('library-dark.png', { maxDiffPixels: 200 });
  });

  test('library landing for a guest in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('library-compact.png', { maxDiffPixels: 200 });
  });

  test.skip('history with three seeded attempts (signed-in path)', async ({ page, context }) => {
    // Skipped until a signed-in fixture exists.
    await context.addInitScript((attempts) => {
      window.localStorage.setItem('tilawah:recent-attempts', JSON.stringify({ attempts }));
    }, SEEDED_ATTEMPTS);

    // Rows show a relative time, so the clock is fixed a few hours after the
    // latest attempt.
    await page.clock.setFixedTime(new Date('2026-05-08T15:00:00.000Z'));

    await page.goto('/history');
    await page.getByRole('region', { name: 'Attempts' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('history-three-attempts.png', {
      fullPage: true,
      maxDiffPixels: 200
    });
  });

  // Signed out, History explains that it needs an account.
  test('history for a guest', async ({ page }) => {
    await page.goto('/history');
    await page.getByRole('heading', { name: /sign in to track/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('history.png', { maxDiffPixels: 200 });
  });

  test('history for a guest in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/history');
    await page.getByRole('heading', { name: /sign in to track/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('history-dark.png', { maxDiffPixels: 200 });
  });

  test('history for a guest in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/history');
    await page.getByRole('heading', { name: /sign in to track/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('history-compact.png', { maxDiffPixels: 200 });
  });

  // Sign in and create account, in the app frame with Profile selected. In an
  // expanded window the ayah panel sits beside the form.
  test('sign-in page', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('heading', { level: 1, name: 'Sign in' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('sign-in.png', { maxDiffPixels: 200 });
  });

  test('sign-in page in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/sign-in');
    await page.getByRole('heading', { level: 1, name: 'Sign in' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('sign-in-dark.png', { maxDiffPixels: 200 });
  });

  test('sign-up page in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/sign-up');
    await page.getByRole('heading', { level: 1, name: 'Create account' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('sign-up-compact.png', { maxDiffPixels: 200 });
  });

  test('practice page in its idle ready state', async ({ page }) => {
    await page.goto('/practice/1/1');
    await page.getByRole('heading', { name: /now you recite/i }).waitFor();
    await teacherAudioReady(page);
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-idle.png', {
      fullPage: true,
      maxDiffPixels: 200,
      // The "Last attempt: N / 100 · {when}" footer ends in a relative
      // time ("yesterday", "2 days ago") computed from Date.now(), so it
      // drifts daily and would make this baseline flaky. Mask it the same
      // way the result scene masks its async-duration player.
      mask: [page.locator('[data-testid="last-attempt"]')]
    });
  });

  test('practice page result view (seeded COMPLETED job)', async ({ page }) => {
    // The job is seeded in db/seed.sql.
    await page.goto('/practice/1/1/result/visual-baseline-fatihah-1');

    // The seeded score 0.86 reads "Beautifully recited"; waiting for it lets
    // the server render and the heading focus settle.
    await page.getByRole('heading', { level: 1, name: /beautifully recited/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-result.png', {
      fullPage: true,
      // The durations depend on when the audio metadata loads, so they are
      // masked. This busiest scene drifts about 900 px between the Docker
      // baseline host and CI, hence the threshold.
      maxDiffPixels: 2000,
      mask: [page.locator('[data-testid="listen-back-duration"]')]
    });
  });

  // The result page follows the system colour scheme and the window size class
  // too.
  test('practice page result view in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/practice/1/1/result/visual-baseline-fatihah-1');
    await page.getByRole('heading', { level: 1, name: /beautifully recited/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-result-dark.png', {
      fullPage: true,
      maxDiffPixels: 2000,
      mask: [page.locator('[data-testid="listen-back-duration"]')]
    });
  });

  test('practice page result view in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/practice/1/1/result/visual-baseline-fatihah-1');
    await page.getByRole('heading', { level: 1, name: /beautifully recited/i }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-result-compact.png', {
      fullPage: true,
      maxDiffPixels: 2000,
      mask: [page.locator('[data-testid="listen-back-duration"]')]
    });
  });

  test('practice page during active recording', async ({ page }) => {
    await page.goto('/practice/1/1');
    await page.getByRole('heading', { name: /now you recite/i }).waitFor();

    // Trigger recording. CI launchOptions enable
    // --use-fake-ui-for-media-stream + --use-fake-device-for-media-stream
    // so the mic permission is auto-granted and a synthetic audio
    // stream backs MediaRecorder.
    await page.getByRole('button', { name: /start recording/i }).click();
    await page.getByRole('heading', { name: /^recording/i }).waitFor();
    await teacherAudioReady(page);
    await stableSnapshot(page);

    // Two regions are inherently non-deterministic and must be masked:
    //   - The mm:ss timer ticks once per second.
    //   - The waveform bars are driven by live mic levels from the
    //     fake stream and vary frame to frame.
    await expect(page).toHaveScreenshot('practice-recording.png', {
      fullPage: true,
      maxDiffPixels: 300,
      mask: [
        page.locator('[data-testid="recording-timer"]'),
        page.locator('[data-testid="recording-waveform"]')
      ]
    });
  });

  // Also captured in dark mode and in a compact window, where the navigation is
  // a bottom bar.
  test('practice page in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/practice/1/1');
    await page.getByRole('heading', { name: /now you recite/i }).waitFor();
    await teacherAudioReady(page);
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-idle-dark.png', {
      fullPage: true,
      maxDiffPixels: 200,
      mask: [page.locator('[data-testid="last-attempt"]')]
    });
  });

  test('practice page in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/practice/1/1');
    await page.getByRole('heading', { name: /now you recite/i }).waitFor();
    await teacherAudioReady(page);
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-idle-compact.png', {
      fullPage: true,
      maxDiffPixels: 200,
      mask: [page.locator('[data-testid="last-attempt"]')]
    });
  });

  // The Arabic pages: right to left, Arabic copy and names, and Arabic-Indic
  // digits.
  test('library landing for a guest in Arabic', async ({ page }) => {
    await page.goto('/ar');
    await page.getByRole('heading', { level: 1, name: 'المكتبة' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('library-ar.png', { maxDiffPixels: 200 });
  });

  test('sign-in page in Arabic in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ar/sign-in');
    await page.getByRole('heading', { level: 1, name: 'تسجيل الدخول' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('sign-in-ar-compact.png', { maxDiffPixels: 200 });
  });

  test('practice page in Arabic', async ({ page }) => {
    await page.goto('/ar/practice/1/1');
    await page.getByRole('heading', { name: 'الآن دورك في التلاوة' }).waitFor();
    await teacherAudioReady(page);
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-idle-ar.png', {
      fullPage: true,
      maxDiffPixels: 200,
      mask: [page.locator('[data-testid="last-attempt"]')]
    });
  });

  test('practice page result view in Arabic in a compact window', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ar/practice/1/1/result/visual-baseline-fatihah-1');
    await page.getByRole('heading', { level: 1, name: 'تلاوة جميلة' }).waitFor();
    await stableSnapshot(page);

    await expect(page).toHaveScreenshot('practice-result-ar-compact.png', {
      fullPage: true,
      maxDiffPixels: 2000,
      mask: [page.locator('[data-testid="listen-back-duration"]')]
    });
  });
});
