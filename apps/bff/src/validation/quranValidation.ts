import { z } from 'zod';

export const surahIdSchema = z
  .string()
  .regex(/^\d+$/, 'surahId must be a numeric string')
  .refine(
    (val) => {
      const num = parseInt(val, 10);
      return num >= 1 && num <= 114;
    },
    { message: 'surahId must be between 1 and 114' }
  );

/** 286 ayahs: Al-Baqarah, the longest surah. */
export const ayahNumberSchema = z
  .number()
  .int('ayahNumber must be an integer')
  .min(1, 'ayahNumber must be at least 1')
  .max(286, 'ayahNumber must be at most 286');
