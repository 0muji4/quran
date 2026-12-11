import { test, expect } from '../fixtures/page-fixtures';

/**
 * Under MOCK_SESSION the mock user has no scores, so the BFF picks from the
 * unpractised branch. Only the link's shape is pinned, not the surah, so a
 * reseed does not break the test.
 */

test.describe('Suggested card', () => {
  test('renders a Begin link pointing at a practice page', async ({ homePage, page }) => {
    await homePage.goto();
    await homePage.verifyLoaded();

    // The "Suggested for you" badge anchors us to the right card
    // (Continue and Surah cards do not contain that phrase).
    const badge = page.getByText(/suggested for you/i);
    await expect(badge).toBeVisible();

    // A loose ancestor matcher, to absorb DOM changes.
    const card = badge.locator('xpath=ancestor::*[self::div or self::article][1]');
    const beginLink = card.getByRole('link', { name: /begin/i });
    await expect(beginLink).toBeVisible();

    const href = await beginLink.getAttribute('href');
    // The href carries the locale prefix, such as `/en/practice/1/1`.
    expect(href).toMatch(/^\/(en|ar)\/practice\/\d+\/1$/);
  });

  test('shows a heading and difficulty label inside the card', async ({ homePage, page }) => {
    await homePage.goto();
    await homePage.verifyLoaded();

    const badge = page.getByText(/suggested for you/i);
    const card = badge.locator('xpath=ancestor::*[self::div or self::article][1]');

    // h2 holds the surah name; we don't pin it so we tolerate either
    // the BFF pick or the local fallback.
    await expect(card.getByRole('heading', { level: 2 })).toBeVisible();

    // Difficulty pill copy is one of Easy / Medium / Hard regardless of
    // whether the BFF responded with a per-user signal or we fell back
    // to the ayah-count heuristic.
    await expect(card.getByText(/^(Easy|Medium|Hard)$/)).toBeVisible();
  });
});
