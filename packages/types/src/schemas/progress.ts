import { z } from "zod";

// ──────────────────────────────────────────
// Content progress update (enrolled learner)
//
// Upserts a row in ``content_progress`` for ``(userId, contentId)``.
// The optional ``score`` is only meaningful for Quiz content; the
// frontend records a ``QuizScore`` row in the same transaction.
// ──────────────────────────────────────────

export const progressUpdateSchema = z.object({
  completed: z.boolean(),
  score: z.coerce.number().min(0).max(100).optional().nullable(),
});
export type ProgressUpdateInput = z.infer<typeof progressUpdateSchema>;

// ──────────────────────────────────────────
// Quiz attempt score
//
// Records a single attempt in ``quiz_score`` and updates the user's
// ``content_progress.completed = true`` + ``score`` atomically.
// Multiple attempts per content are allowed (count is bounded by
// ``content.attempts`` on the read side).
// ──────────────────────────────────────────

export const quizScoreCreateSchema = z.object({
  score: z.coerce
    .number()
    .min(0, "Score cannot be negative")
    .max(100, "Score cannot exceed 100"),
  totalPoints: z.coerce
    .number()
    .int("Total points must be an integer")
    .min(0, "Total points cannot be negative")
    .max(100000, "Total points value is too large"),
  earnedPoints: z.coerce
    .number()
    .min(0, "Earned points cannot be negative")
    .max(100000, "Earned points value is too large"),
  passed: z.boolean().optional().default(false),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(64),
        questionType: z.string().min(1).max(32),
        correct: z.boolean(),
        earned: z.coerce.number().min(0),
        possible: z.coerce.number().min(0),
      }),
    )
    .max(1000),
});
export type QuizScoreCreateInput = z.infer<typeof quizScoreCreateSchema>;
