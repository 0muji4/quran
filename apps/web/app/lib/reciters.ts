// Must match KNOWN_RECITER_IDS in apps/bff/src/me/preferences.ts. Each id has a
// label and helper under `profile.preferences.reciters`.

export const RECITER_IDS = ['husary-muallim'] as const;

export type ReciterId = (typeof RECITER_IDS)[number];

export const isReciterId = (id: string): id is ReciterId =>
  (RECITER_IDS as readonly string[]).includes(id);
