import type { Page } from '@playwright/test';

export class BasePage {
  constructor(protected page: Page) {}

  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
  }

  async navigate(path: string) {
    await this.page.goto(path);
    await this.waitForPageLoad();
  }

  getCurrentUrl(): string {
    return this.page.url();
  }
}
