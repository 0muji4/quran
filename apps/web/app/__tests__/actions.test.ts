import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  requestSignedUploadUrl,
  createScoringJobFromUpload,
  fetchScoringJob,
  fetchSuggestionFromBff,
  fetchSurahs,
  fetchSurahAyahs,
  signInAction,
  signOutAction,
  signUpAction,
  updateEmailAction,
  updatePasswordAction,
  getPreferencesAction,
  updatePreferencesAction
} from '../actions';
import { DEFAULT_PRACTICE_PREFERENCES } from '../lib/preferences';
import {
  mockSignedUploadUrl,
  mockScoringResult,
  mockSurahs,
  mockAyahs
} from '../../test/fixtures/testData';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../lib/auth-cookies';
import { cookies } from 'next/headers';
import { __resetCookies } from '../../test/mocks/next-headers';

// Mock global fetch
global.fetch = vi.fn();

describe('Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('requestSignedUploadUrl', () => {
    it('sends POST request with correct payload and returns signed upload URL', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => mockSignedUploadUrl
      } as Response);

      const result = await requestSignedUploadUrl({
        filename: 'test.webm',
        contentType: 'audio/webm'
      });

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/signed-upload-url'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            filename: 'test.webm',
            contentType: 'audio/webm'
          }),
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          })
        })
      );

      expect(result).toEqual(mockSignedUploadUrl);
      expect(result.url).toBe('https://storage.example.com/upload');
      expect(result.uploadKey).toBe('uploads/test-upload-key.webm');
      expect(result.sessionId).toBe('session-123');
    });

    it('throws error when response is not ok', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid filename' })
      } as Response);

      await expect(
        requestSignedUploadUrl({
          filename: 'invalid.txt',
          contentType: 'text/plain'
        })
      ).rejects.toThrow('Invalid filename');
    });

    it('throws error when response contains error field', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Storage service unavailable' })
      } as Response);

      await expect(
        requestSignedUploadUrl({
          filename: 'test.webm',
          contentType: 'audio/webm'
        })
      ).rejects.toThrow('Storage service unavailable');
    });
  });

  describe('createScoringJobFromUpload', () => {
    it('creates job with upload details and returns scoring result', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => mockScoringResult
      } as Response);

      const result = await createScoringJobFromUpload({
        sessionId: 'session-123',
        uploadKey: 'uploads/test-upload-key.webm',
        surahId: '1',
        ayahNumber: 1
      });

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/scoring-jobs'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            sessionId: 'session-123',
            uploadKey: 'uploads/test-upload-key.webm',
            surahId: '1',
            ayahNumber: 1
          })
        })
      );

      expect(result).toEqual({ ok: true, job: mockScoringResult });
    });

    it('handles job creation without sessionId', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => mockScoringResult
      } as Response);

      const result = await createScoringJobFromUpload({
        uploadKey: 'uploads/test.webm',
        surahId: '2',
        ayahNumber: 5
      });

      expect(result).toEqual({ ok: true, job: mockScoringResult });
    });

    it('returns limit_reached when the BFF answers 429', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: 'scoring job limit reached' })
      } as Response);

      const result = await createScoringJobFromUpload({
        uploadKey: 'uploads/test.webm',
        surahId: '1',
        ayahNumber: 1
      });

      expect(result).toEqual({ ok: false, error: 'limit_reached' });
    });

    it('throws error on failed job creation', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Invalid upload key' })
      } as Response);

      await expect(
        createScoringJobFromUpload({
          uploadKey: 'invalid-key',
          surahId: '1',
          ayahNumber: 1
        })
      ).rejects.toThrow('Invalid upload key');
    });
  });

  describe('fetchScoringJob', () => {
    it('polls for job status and returns scoring result', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => mockScoringResult
      } as Response);

      const result = await fetchScoringJob('job-123');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/scoring-jobs/job-123'),
        expect.objectContaining({
          cache: 'no-store'
        })
      );

      expect(result.jobId).toBe('job-123');
      expect(result.status).toBe('COMPLETED');
    });

    it('returns job with segments when available', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => mockScoringResult
      } as Response);

      const result = await fetchScoringJob('job-123');

      expect(result.segments).toHaveLength(3);
      expect(result.score).toBe(0.85);
      expect(result.feedback).toBeDefined();
    });

    it('throws error when job not found', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
        json: async () => ({ error: 'Job not found' })
      } as Response);

      await expect(fetchScoringJob('nonexistent-job')).rejects.toThrow('Job not found');
    });
  });

  describe('fetchSurahs', () => {
    it('fetches and unwraps surahs array', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ surahs: mockSurahs })
      } as Response);

      const result = await fetchSurahs();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/rsc/surahs'),
        expect.objectContaining({
          cache: 'no-store'
        })
      );

      expect(result).toEqual(mockSurahs);
      expect(result).toHaveLength(3);
      expect(result[0].nameEn).toBe('Al-Fatihah');
    });

    it('returns correct surah data structure', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ surahs: mockSurahs })
      } as Response);

      const result = await fetchSurahs();

      result.forEach((surah) => {
        expect(surah).toHaveProperty('id');
        expect(surah).toHaveProperty('nameEn');
        expect(surah).toHaveProperty('nameAr');
        expect(surah).toHaveProperty('ayahCount');
        expect(surah).toHaveProperty('revelationPlace');
      });
    });

    it('throws error when fetch fails', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Database error' })
      } as Response);

      await expect(fetchSurahs()).rejects.toThrow('Database error');
    });
  });

  describe('fetchSuggestionFromBff', () => {
    it('returns the payload on a successful response', async () => {
      const payload = {
        suggested: { surahId: '103', reason: 'short_unpracticed' as const },
        difficulties: { '1': 'easy' as const, '2': 'hard' as const }
      };
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => payload
      } as Response);

      const result = await fetchSuggestionFromBff();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/me/suggestions'),
        expect.objectContaining({ cache: 'no-store' })
      );
      expect(result).toEqual(payload);
    });

    it('returns null when the BFF responds 401 (guest mode)', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'unauthenticated' })
      } as Response);

      const result = await fetchSuggestionFromBff();

      expect(result).toBeNull();
    });

    it('returns null when fetch throws (network or BFF down)', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('network'));

      const result = await fetchSuggestionFromBff();

      expect(result).toBeNull();
    });
  });

  describe('fetchSurahAyahs', () => {
    it('fetches ayahs for specific surah', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ ayahs: mockAyahs })
      } as Response);

      const result = await fetchSurahAyahs('1');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/rsc/surah/1/ayahs'),
        expect.objectContaining({
          cache: 'no-store'
        })
      );

      expect(result).toEqual(mockAyahs);
      expect(result).toHaveLength(3);
    });

    it('returns ayahs with correct structure', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ ayahs: mockAyahs })
      } as Response);

      const result = await fetchSurahAyahs('1');

      result.forEach((ayah) => {
        expect(ayah).toHaveProperty('id');
        expect(ayah).toHaveProperty('surahId');
        expect(ayah).toHaveProperty('ayahNumber');
        expect(ayah).toHaveProperty('textAr');
      });
    });

    it('includes surah ID in URL path', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ ayahs: mockAyahs })
      } as Response);

      await fetchSurahAyahs('114');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/rsc/surah/114/ayahs'),
        expect.any(Object)
      );
    });

    it('throws error when surah not found', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Surah not found' })
      } as Response);

      await expect(fetchSurahAyahs('999')).rejects.toThrow('Surah not found');
    });
  });

  describe('Network error handling', () => {
    it('handles fetch network errors gracefully', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      await expect(fetchSurahs()).rejects.toThrow('Network error');
    });

    it('handles timeout errors', async () => {
      vi.mocked(fetch).mockRejectedValue(new Error('Request timeout'));

      await expect(
        requestSignedUploadUrl({
          filename: 'test.webm',
          contentType: 'audio/webm'
        })
      ).rejects.toThrow('Request timeout');
    });

    it('handles JSON parse errors', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => {
          throw new Error('Invalid JSON');
        }
      } as unknown as Response);

      await expect(fetchSurahs()).rejects.toThrow('Invalid JSON');
    });
  });

  describe('Auth actions', () => {
    beforeEach(() => {
      __resetCookies();
    });

    const mockAuthSuccess = {
      accessToken: 'access-token-abc',
      refreshToken: 'refresh-token-xyz',
      user: { id: 'user-1', email: 'a@b.co', displayName: 'A' }
    };

    it('signUpAction posts credentials and persists session cookies', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => mockAuthSuccess
      } as Response);

      const result = await signUpAction({
        email: 'a@b.co',
        password: 'hunter2hunter2',
        displayName: 'A'
      });

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/signup'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email: 'a@b.co', password: 'hunter2hunter2', displayName: 'A' })
        })
      );
      expect(result).toEqual({ ok: true, user: mockAuthSuccess.user });
      const store = await cookies();
      expect(store.get(ACCESS_COOKIE)?.value).toBe('access-token-abc');
      expect(store.get(REFRESH_COOKIE)?.value).toBe('refresh-token-xyz');
    });

    it('signUpAction returns email_in_use on 409 collision', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: 'email already in use' })
      } as Response);

      const result = await signUpAction({ email: 'a@b.co', password: 'hunter2hunter2' });

      expect(result).toEqual({ ok: false, error: 'email_in_use' });
      const store = await cookies();
      expect(store.get(ACCESS_COOKIE)).toBeUndefined();
    });

    it('signUpAction returns pending_deletion when the row is in the grace window', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          error: 'this account is scheduled for deletion — sign in to restore it',
          code: 'account_pending_deletion'
        })
      } as Response);

      const result = await signUpAction({ email: 'a@b.co', password: 'hunter2hunter2' });

      expect(result).toEqual({ ok: false, error: 'pending_deletion' });
    });

    it('updateEmailAction returns the code of a refusal', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          error: 'current password is incorrect',
          code: 'current_password_incorrect'
        })
      } as Response);

      const result = await updateEmailAction({ currentPassword: 'x', newEmail: 'b@c.co' });

      expect(result).toEqual({ ok: false, code: 'current_password_incorrect' });
    });

    it('counts a refusal without a known code as a server error', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ error: 'Bad Gateway' })
      } as Response);

      const result = await updatePasswordAction({ currentPassword: 'x', newPassword: 'y' });

      expect(result).toEqual({ ok: false, code: 'server_error' });
    });

    it('signInAction persists cookies on success', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockAuthSuccess
      } as Response);

      const result = await signInAction({ email: 'a@b.co', password: 'pw' });

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login'),
        expect.objectContaining({ method: 'POST' })
      );
      expect(result).toEqual({ ok: true, user: mockAuthSuccess.user, reactivated: false });
      const store = await cookies();
      expect(store.get(ACCESS_COOKIE)?.value).toBe('access-token-abc');
    });

    it('signInAction propagates the reactivated flag from the BFF', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ...mockAuthSuccess, reactivated: true })
      } as Response);

      const result = await signInAction({ email: 'a@b.co', password: 'pw' });

      expect(result).toEqual({ ok: true, user: mockAuthSuccess.user, reactivated: true });
    });

    it('signInAction returns invalid_credentials on 401 without throwing', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'invalid email or password' })
      } as Response);

      const result = await signInAction({ email: 'a@b.co', password: 'wrong' });

      expect(result).toEqual({ ok: false, error: 'invalid_credentials' });
      const store = await cookies();
      expect(store.get(ACCESS_COOKIE)).toBeUndefined();
    });

    it('signInAction throws on non-401 BFF failures', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => ({ error: 'upstream timeout' })
      } as Response);

      await expect(signInAction({ email: 'a@b.co', password: 'pw' })).rejects.toThrow(
        'upstream timeout'
      );
    });

    it('signOutAction clears the auth cookies', async () => {
      const store = await cookies();
      store.set(ACCESS_COOKIE, 'old-access');
      store.set(REFRESH_COOKIE, 'old-refresh');

      await signOutAction();

      expect(store.get(ACCESS_COOKIE)).toBeUndefined();
      expect(store.get(REFRESH_COOKIE)).toBeUndefined();
    });

    it('forwards the access cookie as Authorization Bearer on subsequent BFF calls', async () => {
      const store = await cookies();
      store.set(ACCESS_COOKIE, 'live-token');

      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ surahs: mockSurahs })
      } as Response);

      await fetchSurahs();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/rsc/surahs'),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer live-token' })
        })
      );
    });
  });

  describe('getPreferencesAction', () => {
    const preferences = {
      referenceReciterId: 'husary-muallim',
      defaultPlaybackSpeed: 1.25,
      dailyReminderEnabled: true,
      dailyReminderTime: '07:30'
    };

    it('returns the preferences from the BFF', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ preferences })
      } as Response);

      const result = await getPreferencesAction();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/me/preferences'),
        expect.objectContaining({ cache: 'no-store' })
      );
      expect(result).toEqual(preferences);
    });

    it('falls back to defaults when the BFF read fails', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        json: async () => ({})
      } as Response);

      const result = await getPreferencesAction();

      expect(result).toEqual(DEFAULT_PRACTICE_PREFERENCES);
    });
  });

  describe('updatePreferencesAction', () => {
    it('sends a PATCH with the partial patch and returns the stored preferences', async () => {
      const stored = {
        referenceReciterId: 'husary-muallim',
        defaultPlaybackSpeed: 1,
        dailyReminderEnabled: true,
        dailyReminderTime: '08:00'
      };
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ preferences: stored })
      } as Response);

      const result = await updatePreferencesAction({ dailyReminderEnabled: true });

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/me/preferences'),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ dailyReminderEnabled: true })
        })
      );
      expect(result).toEqual(stored);
    });

    it('throws when the BFF rejects the patch', async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        json: async () => ({ error: 'boom' })
      } as Response);

      await expect(updatePreferencesAction({ dailyReminderEnabled: true })).rejects.toThrow('boom');
    });
  });
});
