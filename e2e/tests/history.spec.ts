import { test, expect } from '../fixtures/page-fixtures';
import { testSurahs } from '../fixtures/test-data';
import { clearTilawahStorage, seedAttempts } from '../utils/storage-helpers';

/** Only the signed-out path: there is no signed-in Playwright fixture yet. */

test.describe('History', () => {
  test('shows the "sign in to track" prompt for anonymous users', async ({ page }) => {
    await clearTilawahStorage(page);

    await page.goto('/history');

    const main = page.locator('#main-content');
    await expect(main.getByText(/sign in to track your practice/i)).toBeVisible();
    await expect(main.getByRole('link', { name: /^sign in$/i })).toBeVisible();
  });

  test.skip('renders seeded attempts and links back to /practice (signed-in path)', async ({
    page
  }) => {
    // Skipped until a signed-in fixture exists: the cache returns nothing to a
    // signed-out user.
    const attempt = {
      id: 'job-test-1',
      surahId: testSurahs.alFatihah.id,
      surahNameEn: testSurahs.alFatihah.nameEn,
      ayahNumber: 1,
      score: 87,
      jobId: 'job-test-1',
      createdAt: new Date().toISOString(),
      status: 'COMPLETED' as const
    };
    await seedAttempts(page, [attempt]);

    await page.goto('/history');

    await expect(page.getByText(/al-fatihah · ayah 1/i)).toBeVisible();
    await expect(page.getByText(/^87$/)).toBeVisible();

    await page
      .getByRole('link', { name: /al-fatihah/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/practice\/1\/1$/);
  });
});
