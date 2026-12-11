import type { Response } from 'express';
import type { ApiErrorCode } from '@quran-project/shared-ts';

/** `extra` carries fields a particular error adds, such as validation issues. */
export const sendError = (
  res: Response,
  status: number,
  code: ApiErrorCode,
  error: string,
  extra: Record<string, unknown> = {}
): Response => res.status(status).json({ error, code, ...extra });
