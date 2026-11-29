import type { LearningPreferences } from '@app/shared';
import { pool } from '../../db/pool.js';

export async function getLearningPreferences(userId: string): Promise<LearningPreferences> {
  const { rows: [row] } = await pool.query<LearningPreferences>(
    'SELECT explanation_language AS language, study_weekdays AS days FROM users WHERE id = $1', [userId],
  );
  return row ?? { language: 'ru', days: null };
}

export async function updateLearningPreferences(userId: string, patch: Partial<LearningPreferences>) {
  const { rows: [row] } = await pool.query<LearningPreferences>(
    `UPDATE users SET explanation_language = coalesce($2, explanation_language),
       study_weekdays = coalesce($3, study_weekdays), updated_at = now()
     WHERE id = $1 RETURNING explanation_language AS language, study_weekdays AS days`,
    [userId, patch.language ?? null, patch.days?.slice().sort((a, b) => a - b) ?? null],
  );
  return row;
}
