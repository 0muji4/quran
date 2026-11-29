import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { isApiErrorCode } from '@quran-project/shared-ts';
import { sendError } from '../errors.js';

describe('sendError', () => {
  it('sends the status, the message and the code, with any extra fields', async () => {
    const app = express();
    app.get('/conflict', (_req, res) => {
      sendError(res, 409, 'google_link_required', 'link_required', { provider: 'google' });
    });

    const response = await request(app).get('/conflict');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: 'link_required',
      code: 'google_link_required',
      provider: 'google'
    });
    expect(isApiErrorCode(response.body.code)).toBe(true);
  });
});

// Every error goes through sendError, so every error carries a code. This
// fails when a route writes an error body of its own.
describe('error responses', () => {
  it('are all sent through sendError', () => {
    const src = join(__dirname, '..', '..');
    const sources = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          return name === '__tests__' || name === 'gen' ? [] : sources(path);
        }
        return name.endsWith('.ts') ? [path] : [];
      });

    const offenders = sources(src).filter((path) =>
      /\.json\(\{\s*errors?\s*:/.test(readFileSync(path, 'utf8'))
    );
    expect(offenders.map((path) => relative(src, path))).toEqual([]);
  });
});
