import { z } from "zod";

// ──────────────────────────────────────────
// Quiz JSON document
//
// Shape stored in R2 under the `quizzes/` prefix and served via
// `GET /admin/content/:id/quiz-json`. The server treats the body as
// opaque at write-time (only the URL is persisted) but validates the
// structure at read-time so consumers can trust the contract.
// ──────────────────────────────────────────

const questionId = z
  .string()
  .min(1, "Question id is required")
  .max(64, "Question id is too long")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "Question id must be alphanumeric, dash or underscore",
  );

const optionText = z
  .string()
  .min(1, "Option text is required")
  .max(500, "Option text is too long");

const pointsSchema = z.coerce
  .number()
  .int("Points must be an integer")
  .min(0, "Points cannot be negative")
  .max(1000, "Points value is too large")
  .default(1);

const baseQuestion = {
  id: questionId,
  question: z
    .string()
    .min(1, "Question text is required")
    .max(2000, "Question text is too long"),
  points: pointsSchema,
  explanation: z.string().max(2000, "Explanation is too long").optional(),
};

const singleChoiceQuestion = z.object({
  ...baseQuestion,
  type: z.literal("single"),
  options: z
    .array(optionText)
    .min(2, "Single-choice question needs at least 2 options")
    .max(20, "Too many options (max 20)"),
  correctAnswer: z.string().min(1, "Correct answer is required"),
});

const multipleChoiceQuestion = z.object({
  ...baseQuestion,
  type: z.literal("multiple"),
  options: z
    .array(optionText)
    .min(2, "Multiple-choice question needs at least 2 options")
    .max(20, "Too many options (max 20)"),
  correctAnswer: z
    .array(z.string().min(1))
    .min(1, "Select at least one correct answer"),
});

const trueFalseQuestion = z.object({
  ...baseQuestion,
  type: z.literal("truefalse"),
  correctAnswer: z.boolean({
    error: "Correct answer must be true or false",
  }),
});

const shortAnswerQuestion = z.object({
  ...baseQuestion,
  type: z.literal("short"),
  correctAnswer: z
    .array(z.string().min(1).max(500))
    .min(1, "Provide at least one accepted answer"),
});

export const quizQuestionSchema = z.discriminatedUnion("type", [
  singleChoiceQuestion,
  multipleChoiceQuestion,
  trueFalseQuestion,
  shortAnswerQuestion,
]);
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type QuizQuestionType = QuizQuestion["type"];

export const quizQuestionTypes = [
  "single",
  "multiple",
  "truefalse",
  "short",
] as const satisfies readonly QuizQuestionType[];

export const quizJsonSchema = z.object({
  version: z.literal(1).default(1),
  title: z
    .string()
    .min(1, "Quiz title is required")
    .max(200, "Quiz title is too long"),
  description: z.string().max(2000, "Quiz description is too long").optional(),
  passingScore: z.coerce
    .number()
    .int("Passing score must be an integer")
    .min(0, "Passing score cannot be negative")
    .max(100, "Passing score cannot exceed 100")
    .default(70),
  shuffleQuestions: z.boolean().default(false),
  timeLimit: z.coerce
    .number()
    .int("Time limit must be an integer (seconds)")
    .positive("Time limit must be positive")
    .max(86400, "Time limit too large")
    .optional(),
  questions: z
    .array(quizQuestionSchema)
    .min(1, "Quiz must have at least one question")
    .max(500, "Quiz has too many questions (max 500)"),
});
export type QuizJson = z.infer<typeof quizJsonSchema>;

/**
 * Demo document used for placeholder text in the upload-mode textarea and
 * referenced by the "Demo JSON" tooltip on the quiz form.
 */
export const QUIZ_JSON_DEMO: QuizJson = {
  version: 1,
  title: "JavaScript Basics",
  description: "A quick check on fundamental JavaScript concepts.",
  passingScore: 70,
  shuffleQuestions: false,
  timeLimit: 600,
  questions: [
    {
      id: "q1",
      type: "single",
      question: "Which keyword declares a block-scoped variable?",
      options: ["var", "let", "const", "Both let and const"],
      correctAnswer: "Both let and const",
      points: 1,
      explanation: "var is function-scoped; let and const are block-scoped.",
    },
    {
      id: "q2",
      type: "multiple",
      question: "Which of the following are primitive types in JavaScript?",
      options: ["string", "number", "object", "boolean", "array"],
      correctAnswer: ["string", "number", "boolean"],
      points: 2,
    },
    {
      id: "q3",
      type: "truefalse",
      question: "`null === undefined` evaluates to true.",
      correctAnswer: false,
      points: 1,
      explanation: "Strict equality distinguishes null from undefined.",
    },
    {
      id: "q4",
      type: "short",
      question:
        "Name the array method that returns a new array with elements that pass a test.",
      correctAnswer: ["filter", ".filter()", "Array.prototype.filter"],
      points: 1,
    },
  ],
};
