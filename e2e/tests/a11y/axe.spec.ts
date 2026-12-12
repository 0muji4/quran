import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Empty: every violation fails the run with its rule ID and help URL.
const KNOWN_VIOLATIONS: readonly string[] = [];

const KNOWN = new Set<string>(KNOWN_VIOLATIONS);

const ROUTES = [
  { name: 'library', path: '/' },
  { name: 'practice', path: '/practice/1/1' },
  { name: 'history', path: '/history' }
];

test.describe('axe a11y baseline', () => {
  for (const route of ROUTES) {
    test(`${route.name} (${route.path}) has no unexpected a11y violations`, async ({ page }) => {
      await page.goto(route.path);
      // Wait for the route's main heading so axe scans a hydrated DOM.
      await page.getByRole('heading').first().waitFor({ state: 'visible' });

      const results = await new AxeBuilder({ page }).analyze();
      const unexpected = results.violations.filter((v) => !KNOWN.has(v.id));

      expect(
        unexpected,
        unexpected.length > 0
          ? `Unexpected axe violations on ${route.path}: ${unexpected
              .map((v) => `${v.id} (${v.help})`)
              .join(', ')}`
          : 'no unexpected violations'
      ).toEqual([]);
    });
  }
});
