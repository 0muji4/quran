import { defineTokens } from '@pandacss/dev';

// Values each platform sets for itself, following Material 3 as Android does.

export const elevation = defineTokens.shadows({
  level1: { value: '0 1px 2px rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.15)' },
  level2: { value: '0 1px 2px rgba(0, 0, 0, 0.3), 0 2px 6px 2px rgba(0, 0, 0, 0.15)' },
  level3: { value: '0 1px 3px rgba(0, 0, 0, 0.3), 0 4px 8px 3px rgba(0, 0, 0, 0.15)' },
  level4: { value: '0 2px 3px rgba(0, 0, 0, 0.3), 0 6px 10px 4px rgba(0, 0, 0, 0.15)' },
  level5: { value: '0 4px 4px rgba(0, 0, 0, 0.3), 0 8px 12px 6px rgba(0, 0, 0, 0.15)' }
});

export const roundedShape = defineTokens.radii({
  full: { value: '9999px' }
});
