import { createHash } from 'crypto';
import { Router } from 'express';
import type { AuthedRequest } from '../auth/index.js';
import { requireAuth } from '../auth/index.js';
import { fetchSurahsFromBackend, fetchSurahFromBackend } from '../infra/index.js';
import { getScoringJob } from '../jobs/index.js';
import { telemetry } from '../telemetry/index.js';
import { sendError } from '../server/errors.js';

export const rscRouter = Router();

const scoresRequestDuration = telemetry.meter.createHistogram('bff.rsc.scores.request.duration', {
  description: 'Duration of score lookup requests',
  unit: 'ms'
});

rscRouter.get('/surahs', async (req: AuthedRequest, res) => {
  try {
    const surahs = await fetchSurahsFromBackend();
    res.json({
      user: req.session ?? null,
      surahs: surahs.map((surah) => ({
        id: surah.id,
        nameEn: surah.nameEn,
        nameAr: surah.nameAr,
        ayahCount: surah.ayahCount,
        revelationPlace: surah.revelationPlace
      }))
    });
  } catch (error) {
    console.error('Failed to fetch surahs from backend:', error);
    sendError(res, 502, 'server_error', 'Failed to fetch surahs');
  }
});

rscRouter.get('/surah/:surahId/ayahs', async (req: AuthedRequest, res) => {
  const surahId = String(req.params.surahId);
  try {
    const surah = await fetchSurahFromBackend(surahId);

    if (!surah) {
      sendError(res, 404, 'not_found', 'Surah not found');
      return;
    }

    res.json({
      user: req.session ?? null,
      surah: {
        id: surah.id,
        nameEn: surah.nameEn,
        nameAr: surah.nameAr
      },
      ayahs: surah.ayahs
    });
  } catch (error) {
    console.error(`Failed to fetch surah ${surahId} from backend:`, error);
    sendError(res, 502, 'server_error', 'Failed to fetch surah');
  }
});

rscRouter.get('/scores/:sessionId', async (req: AuthedRequest, res) => {
  const startedAt = Date.now();
  const sessionId = String(req.params.sessionId);
  const session = requireAuth(req, res);
  if (!session) return;
  let job;
  try {
    job = await getScoringJob(sessionId, session.id);
  } catch (error) {
    sendError(res, 502, 'server_error', 'Scores unavailable');
    scoresRequestDuration.record(Date.now() - startedAt, {
      route: '/scores/:sessionId',
      method: 'GET',
      session_id: sessionId,
      status: 'backend_error'
    });
    console.error('scores fetch failed', { session_id: sessionId, error });
    return;
  }

  if (!job) {
    sendError(res, 404, 'not_found', 'Scores not found');
    scoresRequestDuration.record(Date.now() - startedAt, {
      route: '/scores/:sessionId',
      method: 'GET',
      session_id: sessionId,
      status: 'not_found'
    });
    console.info('scores not found', { session_id: sessionId });
    return;
  }

  const summary = {
    status: job.status,
    score: job.score ?? null,
    verdict: job.verdict ?? null,
    createdAt: job.createdAt,
    segmentCount: job.segments.length
  };
  const summaryHash = createHash('sha256').update(JSON.stringify(summary)).digest('hex');
  const etag = `"${summaryHash}"`;
  res.setHeader('ETag', etag);

  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    scoresRequestDuration.record(Date.now() - startedAt, {
      route: '/scores/:sessionId',
      method: 'GET',
      session_id: sessionId,
      status: 'not_modified'
    });
    console.info('scores not modified', { session_id: sessionId });
    return;
  }

  res.json({
    sessionId,
    attempts: {
      summary,
      segments: job.segments,
      evaluation: job.evaluation ?? null
    }
  });
  scoresRequestDuration.record(Date.now() - startedAt, {
    route: '/scores/:sessionId',
    method: 'GET',
    session_id: sessionId,
    status: job.status
  });
  console.info('scores fetched', { session_id: sessionId, status: job.status });
});
