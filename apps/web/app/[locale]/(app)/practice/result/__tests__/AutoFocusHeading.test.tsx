import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AutoFocusHeading } from '../AutoFocusHeading';

afterEach(() => cleanup());

describe('AutoFocusHeading', () => {
  it('renders an h1 and pulls focus on mount so screen readers announce the result page', () => {
    const { container } = render(<AutoFocusHeading>Some work to do</AutoFocusHeading>);
    const h1 = container.querySelector('h1');
    expect(h1).not.toBeNull();
    expect(h1).toHaveTextContent('Some work to do');
    expect(h1).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(h1);
  });
});
