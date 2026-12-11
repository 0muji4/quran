import { test, expect } from '../fixtures/page-fixtures';
import { testSurahs } from '../fixtures/test-data';

test.describe('Error Handling', () => {
  test.beforeEach(async ({ page, browserName }) => {
    // Playwright knows the `microphone` permission only on Chromium; elsewhere
    // grantPermissions throws.
    if (browserName === 'chromium') {
      await page.context().grantPermissions(['microphone']);
    }
  });

  test('should fall back to ayah 1 when only the surah is provided', async ({
    page,
    recordPage
  }) => {
    // A legacy query URL redirects to the path form; no ayah means ayah 1.
    await page.goto(`/practice?surah=${testSurahs.alFatihah.id}`);
    await expect(page).toHaveURL(new RegExp(`/practice/${testSurahs.alFatihah.id}/1$`));
    await expect(recordPage.micButton).toBeVisible();
  });

  test('should redirect to home when an unknown surah is requested', async ({ page, homePage }) => {
    await page.goto('/practice/999/1');
    // The page falls back to the locale-prefixed home.
    await expect(page).toHaveURL(/\/(en|ar)\/?(\?.*)?$/);
    await expect(homePage.heading).toBeVisible();
  });

  test('should handle a quick start/stop without crashing', async ({ recordPage, browserName }) => {
    // MediaRecorder + the Chromium-only `--use-fake-device-for-media-stream`
    // launch flag are what make `startRecording()` succeed in headless CI.
    // Firefox / WebKit have no equivalent, so this scenario can't run on
    // them without a real microphone source.
    test.skip(browserName !== 'chromium', 'MediaRecorder fake-mic flags are Chromium-only');

    await recordPage.goto(testSurahs.alFatihah.id, 1);

    await recordPage.startRecording();
    await recordPage.waitForRecordingState();
    await recordPage.page.waitForTimeout(150);
    await recordPage.stopRecording();
    await recordPage.waitForRecordingEnded();

    // Whatever the result, the practice page must still be intact. After a
    // quick stop the panel may end up in any of the post-recording states —
    // analysing if the audio made it through, or "couldn't process" if the
    // client-side too-short guard kicked in (the test stops after 150 ms).
    await expect(recordPage.listenToTeacherHeading).toBeVisible();
    await expect(
      recordPage.nowYouReciteHeading
        .or(recordPage.recordingHeading)
        .or(recordPage.analysingHeading)
        .or(recordPage.couldNotProcessHeading)
    ).toBeVisible();
  });

  test('should reset state on a page reload during recording', async ({
    page,
    recordPage,
    browserName
  }) => {
    test.skip(browserName !== 'chromium', 'MediaRecorder fake-mic flags are Chromium-only');

    await recordPage.goto(testSurahs.alFatihah.id, 1);

    await recordPage.startRecording();
    await recordPage.waitForRecordingState();

    await page.reload();

    await expect(recordPage.micButton).toBeVisible();
    await expect(recordPage.recordingHeading).not.toBeVisible();
  });
});
