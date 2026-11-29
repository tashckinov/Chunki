import { z } from 'zod';

export const explanationLanguageSchema = z.enum(['ru', 'en']);
export const learningPreferencesPatchSchema = z.object({
  language: explanationLanguageSchema.optional(),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7)
    .refine((days) => new Set(days).size === days.length).optional(),
}).strict().refine(({ language, days }) => language !== undefined || days !== undefined);
export type ExplanationLanguage = z.infer<typeof explanationLanguageSchema>;
export interface LearningPreferences { language: ExplanationLanguage; days: number[] | null }
