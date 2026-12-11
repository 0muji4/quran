import { expect, test } from '@playwright/test';

/**
 * These do not count Tab presses: the controls between the skip link and the
 * first surah may change. They check that each control is focusable and that
 * activating it works.
 */

test.describe('keyboard-only flow', () => {
  test('skip link is the first focus stop and lands on main', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const firstFocusText = await page.evaluate(() => document.activeElement?.textContent ?? '');
    expect(firstFocusText.trim()).toMatch(/skip to main content/i);

    await page.keyboard.press('Enter');
    const focusedTagAfterActivate = await page.evaluate(
      () => document.activeElement?.tagName ?? ''
    );
    expect(focusedTagAfterActivate.toLowerCase()).toBe('main');
  });

  test('surah card on the library is keyboard-activatable', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();

    const surahLink = page.getByRole('link', { name: /al-fatihah/i }).first();
    await surahLink.focus();
    await expect(surahLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/practice\/1\/1$/);
  });

  test('mic button on the practice page is keyboard-activatable', async ({ page }) => {
    await page.goto('/practice/1/1');

    const mic = page.getByRole('button', { name: /start recording/i });
    await mic.focus();
    await expect(mic).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /^recording/i })).toBeVisible();
  });
});
