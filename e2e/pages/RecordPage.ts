import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class RecordPage extends BasePage {
  readonly micButton: Locator;
  readonly stopButton: Locator;
  readonly nowYouReciteHeading: Locator;
  readonly recordingHeading: Locator;
  readonly analysingHeading: Locator;
  readonly couldNotProcessHeading: Locator;
  readonly listenToTeacherHeading: Locator;
  readonly idleCaption: Locator;
  readonly recordingCaption: Locator;
  readonly previousAyahLink: Locator;
  readonly nextAyahLink: Locator;
  readonly tryAgainButton: Locator;

  constructor(page: Page) {
    super(page);

    this.micButton = page.getByRole('button', { name: /start recording/i });
    this.stopButton = page.getByRole('button', { name: /stop recording/i });

    this.nowYouReciteHeading = page.getByRole('heading', { name: /now you recite/i });
    this.recordingHeading = page.getByRole('heading', { name: /^recording/i });
    this.analysingHeading = page.getByRole('heading', { name: /analysing your recitation/i });
    this.couldNotProcessHeading = page.getByRole('heading', {
      name: /couldn.?t hear that clearly/i
    });
    this.listenToTeacherHeading = page.getByRole('heading', { name: /listen to the teacher/i });

    this.idleCaption = page.getByText(/tap the mic to begin/i);
    this.recordingCaption = page.getByText(/tap to stop and submit/i);

    this.previousAyahLink = page.getByRole('link', { name: /previous ayah/i });
    this.nextAyahLink = page.getByRole('link', { name: /next ayah/i });
    this.tryAgainButton = page.getByRole('button', { name: /try again/i });
  }

  async goto(surahId: string | number = '1', ayahNumber: number = 1) {
    await this.navigate(`/practice/${surahId}/${ayahNumber}`);
  }

  async startRecording() {
    await expect(this.micButton).toBeVisible();
    await this.micButton.click();
    // Allow getUserMedia + AudioContext to come online.
    await this.page.waitForTimeout(500);
  }

  /** Uploading and scoring are not asserted: they depend on real audio. */
  async stopRecording() {
    await expect(this.stopButton).toBeVisible();
    await this.stopButton.click();
  }

  async waitForRecordingState(timeout = 5000) {
    await expect(this.recordingHeading).toBeVisible({ timeout });
  }

  async waitForRecordingEnded(timeout = 10000) {
    await expect(this.recordingHeading).not.toBeVisible({ timeout });
  }

  async verifyIdleState() {
    await expect(this.nowYouReciteHeading).toBeVisible();
    await expect(this.micButton).toBeVisible();
    await expect(this.idleCaption).toBeVisible();
  }

  /** Best-effort: without real scoring in CI the score rarely appears. */
  async readScore(): Promise<string | null> {
    const scoreLocator = this.page.locator('text=/\\b\\d{1,3}\\s*\\/\\s*100\\b/').first();
    if (await scoreLocator.isVisible().catch(() => false)) {
      return scoreLocator.textContent();
    }
    return null;
  }

  async getErrorMessage(): Promise<string | null> {
    const errorLocator = this.page.locator('.status.error, [role="alert"]').first();
    if (await errorLocator.isVisible().catch(() => false)) {
      return errorLocator.textContent();
    }
    return null;
  }
}
