// Reciter catalogue for the Profile preferences card — interim home until a
// reciters API exists (Issue #476). The id set mirrors the BFF enum in
// apps/bff/src/me/preferences.ts; keep them in sync. Each id names its
// label and helper under `profile.preferences.reciters` in the messages.

export const RECITER_IDS = ['husary-muallim'] as const;

export type ReciterId = (typeof RECITER_IDS)[number];

export const isReciterId = (id: string): id is ReciterId =>
  (RECITER_IDS as readonly string[]).includes(id);
