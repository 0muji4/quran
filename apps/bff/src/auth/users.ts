import { getDatabasePool } from '../infra/storage.js';

export const VALID_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type UserLevel = (typeof VALID_LEVELS)[number];

export interface UserRow {
  id: string;
  email: string;
  displayName: string | null;
  passwordHash: string | null;
  createdAt: Date;
  level: UserLevel | null;
  passwordChangedAt: Date | null;
  // Non-null while the account is in the 30-day grace window.
  deletedAt: Date | null;
}

export const USER_COLUMNS = `id, email, display_name, password_hash, created_at, level, password_changed_at, deleted_at`;

export const mapRow = (row: Record<string, unknown>): UserRow => ({
  id: row.id as string,
  email: row.email as string,
  displayName: (row.display_name as string | null) ?? null,
  passwordHash: (row.password_hash as string | null) ?? null,
  createdAt: row.created_at instanceof Date ? row.created_at : new Date(row.created_at as string),
  level: isUserLevel(row.level) ? row.level : null,
  passwordChangedAt:
    row.password_changed_at == null
      ? null
      : row.password_changed_at instanceof Date
        ? row.password_changed_at
        : new Date(row.password_changed_at as string),
  deletedAt:
    row.deleted_at == null
      ? null
      : row.deleted_at instanceof Date
        ? row.deleted_at
        : new Date(row.deleted_at as string)
});

const isUserLevel = (value: unknown): value is UserLevel =>
  typeof value === 'string' && (VALID_LEVELS as readonly string[]).includes(value);

// Soft-deleted accounts read as not found unless includeDeleted is set.
interface LookupOptions {
  includeDeleted?: boolean;
}

const deletedAtClause = (opts: LookupOptions | undefined): string =>
  opts?.includeDeleted ? '' : ' AND deleted_at IS NULL';

export const findUserByEmail = async (
  email: string,
  options?: LookupOptions
): Promise<UserRow | null> => {
  const pool = getDatabasePool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = $1${deletedAtClause(options)}`,
    [email]
  );
  if (!result.rowCount) return null;
  return mapRow(result.rows[0]);
};

export const findUserById = async (
  id: string,
  options?: LookupOptions
): Promise<UserRow | null> => {
  const pool = getDatabasePool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE id = $1${deletedAtClause(options)}`,
    [id]
  );
  if (!result.rowCount) return null;
  return mapRow(result.rows[0]);
};

// `undefined` leaves a column unchanged; `null` clears it.
export const updateUserProfile = async (
  id: string,
  updates: { displayName?: string | null; level?: UserLevel | null }
): Promise<UserRow | null> => {
  const pool = getDatabasePool();
  if (!pool) return null;
  // Not COALESCE: it would treat an explicit null as no update.
  const sets: string[] = ['updated_at = NOW()'];
  const values: unknown[] = [];
  if (Object.prototype.hasOwnProperty.call(updates, 'displayName')) {
    values.push(updates.displayName ?? null);
    sets.push(`display_name = $${values.length}`);
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'level')) {
    values.push(updates.level ?? null);
    sets.push(`level = $${values.length}`);
  }
  if (values.length === 0) {
    return findUserById(id);
  }
  values.push(id);
  // So an UPDATE racing a soft delete cannot write to the deleted row.
  const result = await pool.query(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $${values.length} AND deleted_at IS NULL RETURNING ${USER_COLUMNS}`,
    values
  );
  if (!result.rowCount) return null;
  return mapRow(result.rows[0]);
};

// Separate from updateUserProfile because the caller must verify the current password first.
export type UpdateEmailOutcome = UserRow | 'conflict' | null;

export const updateUserEmail = async (
  id: string,
  newEmail: string
): Promise<UpdateEmailOutcome> => {
  const pool = getDatabasePool();
  if (!pool) return null;
  try {
    const result = await pool.query(
      `UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING ${USER_COLUMNS}`,
      [newEmail, id]
    );
    if (!result.rowCount) return null;
    return mapRow(result.rows[0]);
  } catch (error: unknown) {
    // 23505: the users.email UNIQUE index.
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === '23505'
    ) {
      return 'conflict';
    }
    throw error;
  }
};

export const updateUserPassword = async (id: string, passwordHash: string): Promise<boolean> => {
  const pool = getDatabasePool();
  if (!pool) return false;
  const result = await pool.query(
    `UPDATE users SET password_hash = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL`,
    [passwordHash, id]
  );
  return (result.rowCount ?? 0) > 0;
};

export const SOFT_DELETE_GRACE_DAYS = 30;

// FK CASCADE deletes the user's attempts, scores and refresh tokens with the row.
export const purgeExpiredSoftDeletedUsers = async (
  graceDays: number = SOFT_DELETE_GRACE_DAYS
): Promise<number> => {
  const pool = getDatabasePool();
  if (!pool) return 0;
  const result = await pool.query(
    `DELETE FROM users WHERE deleted_at IS NOT NULL AND deleted_at < NOW() - ($1 || ' days')::interval`,
    [String(graceDays)]
  );
  return result.rowCount ?? 0;
};

// False when the row was already live.
export const reactivateUser = async (id: string): Promise<boolean> => {
  const pool = getDatabasePool();
  if (!pool) return false;
  const result = await pool.query(
    `UPDATE users SET deleted_at = NULL, updated_at = NOW() WHERE id = $1 AND deleted_at IS NOT NULL`,
    [id]
  );
  return (result.rowCount ?? 0) > 0;
};

// False when the row was already soft-deleted.
export const softDeleteUser = async (id: string): Promise<boolean> => {
  const pool = getDatabasePool();
  if (!pool) return false;
  const result = await pool.query(
    `UPDATE users SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  );
  return (result.rowCount ?? 0) > 0;
};

export const createUserWithPassword = async (input: {
  email: string;
  displayName: string | null;
  passwordHash: string;
  level: UserLevel | null;
}): Promise<UserRow> => {
  const pool = getDatabasePool();
  if (!pool) throw new Error('database not configured');
  const result = await pool.query(
    `
    INSERT INTO users (email, display_name, password_hash, level, password_changed_at)
    VALUES ($1, $2, $3, $4, NOW())
    RETURNING ${USER_COLUMNS}
    `,
    [input.email, input.displayName, input.passwordHash, input.level]
  );
  return mapRow(result.rows[0]);
};
