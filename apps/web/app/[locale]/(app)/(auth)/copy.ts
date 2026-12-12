// Display copy lives in messages/{en,ar}.json; these are form-state keys.

export type AuthMode = 'signin' | 'signup';

export const LEVEL_VALUES = ['beginner', 'intermediate', 'advanced'] as const;
export type LevelValue = (typeof LEVEL_VALUES)[number];
