import { expect, test } from '@playwright/test';

/** These run only in the 375, 768 and 1024 px projects. */

const horizontalOverflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('mobile layout regression', () => {
  test('library page does not overflow horizontally', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();

    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test('practice page does not overflow horizontally', async ({ page }) => {
    await page.goto('/practice/1/1');
    await expect(page.getByRole('heading', { name: /now you recite/i })).toBeVisible();

    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test('practice mic button keeps the 44 px tap-target floor', async ({ page }) => {
    await page.goto('/practice/1/1');
    const mic = page.getByRole('button', { name: /start recording/i });
    await expect(mic).toBeVisible();

    const box = await mic.boundingBox();
    expect(box, 'mic button must report a bounding box').not.toBeNull();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  });
});
