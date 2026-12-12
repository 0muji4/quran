// Not in actions.ts: a 'use server' file may export only async functions. Must
// match apps/bff/src/me/preferences.ts.
export interface PracticePreferences {
  referenceReciterId: string;
  defaultPlaybackSpeed: number;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // "HH:mm" (24h)
}

// Returned when the BFF read fails, so the card always renders.
export const DEFAULT_PRACTICE_PREFERENCES: PracticePreferences = {
  referenceReciterId: 'husary-muallim',
  defaultPlaybackSpeed: 1,
  dailyReminderEnabled: false,
  dailyReminderTime: '08:00'
};
