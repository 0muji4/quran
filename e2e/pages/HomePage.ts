import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  readonly heading: Locator = this.page.getByRole('heading', {
    level: 1,
    name: 'Library'
  });

  readonly searchInput: Locator = this.page.getByPlaceholder(/search by surah/i);

  async goto() {
    await this.navigate('/');
  }

  async verifyLoaded() {
    await expect(this.heading).toBeVisible();
  }

  surahCard(name: string): Locator {
    return this.page.getByRole('link', { name: new RegExp(name, 'i') }).first();
  }

  async openSurah(name: string) {
    await this.surahCard(name).click();
    await this.page.waitForURL(/\/practice/);
  }
}
