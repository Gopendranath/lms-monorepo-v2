"use client";

import { useMemo } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Plus,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Textarea } from "@lms/ui/components/textarea";
import { Checkbox } from "@lms/ui/components/checkbox";
import { Badge } from "@lms/ui/components/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@lms/ui/components/field";
import { Separator } from "@lms/ui/components/separator";
import {
  QUIZ_JSON_DEMO,
  quizJsonSchema,
  type QuizJson,
  type QuizQuestion,
  type QuizQuestionType,
} from "@lms/types";

// ──────────────────────────────────────────
// Draft state shape (kept in FormState)
// ──────────────────────────────────────────

export interface QuizOptionDraft {
  id: string;
  text: string;
}

export interface QuizQuestionDraft {
  id: string;
  type: QuizQuestionType;
  question: string;
  points: string;
  explanation: string;
  options: QuizOptionDraft[];
  correctSingle: string;
  correctMultiple: string[];
  correctBoolean: "true" | "false" | "";
  correctShort: string[];
}

export interface QuizDraftMeta {
  title: string;
  description: string;
  passingScore: string;
  shuffle: boolean;
  timeLimit: string;
}

export type QuizDraftQuestions = QuizQuestionDraft[];

let counter = 0;
function nextLocalId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}

export function newQuizQuestionDraft(
  type: QuizQuestionType = "single",
): QuizQuestionDraft {
  const base: QuizQuestionDraft = {
    id: nextLocalId("q"),
    type,
    question: "",
    points: "1",
    explanation: "",
    options:
      type === "single" || type === "multiple"
        ? [
            { id: nextLocalId("o"), text: "" },
            { id: nextLocalId("o"), text: "" },
          ]
        : [],
    correctSingle: "",
    correctMultiple: [],
    correctBoolean: type === "truefalse" ? "" : "",
    correctShort: type === "short" ? [""] : [],
  };
  return base;
}

export function newQuizDraft(): {
  meta: QuizDraftMeta;
  questions: QuizDraftQuestions;
} {
  return {
    meta: {
      title: "",
      description: "",
      passingScore: "70",
      shuffle: false,
      timeLimit: "",
    },
    questions: [newQuizQuestionDraft("single")],
  };
}

// ──────────────────────────────────────────
// Manual → JSON conversion + validation
// ──────────────────────────────────────────

export interface QuizBuildError {
  questionId: string;
  field: "question" | "options" | "correct" | "points";
  message: string;
}

export interface QuizBuildResult {
  ok: boolean;
  json?: QuizJson;
  errors: QuizBuildError[];
  totalPoints: number;
  questionCount: number;
}

function safeNumber(input: string, fallback: number): number {
  const n = Number(input);
  return Number.isFinite(n) ? n : fallback;
}

export function buildQuizJson(
  meta: QuizDraftMeta,
  questions: QuizDraftQuestions,
): QuizBuildResult {
  const errors: QuizBuildError[] = [];

  if (!meta.title.trim()) {
    errors.push({
      questionId: "__meta__",
      field: "question",
      message: "Quiz title is required",
    });
  }

  if (questions.length === 0) {
    errors.push({
      questionId: "__meta__",
      field: "question",
      message: "Add at least one question",
    });
  }

  const builtQuestions: QuizQuestion[] = [];
  for (const q of questions) {
    if (!q.question.trim()) {
      errors.push({
        questionId: q.id,
        field: "question",
        message: "Question text is required",
      });
      continue;
    }

    const points = Math.max(0, Math.floor(safeNumber(q.points, 0)));
    const base = {
      id: q.id,
      question: q.question.trim(),
      points,
      explanation: q.explanation.trim() || undefined,
    } as const;

    if (q.type === "single") {
      const opts = q.options
        .map((o) => ({ id: o.id, text: o.text.trim() }))
        .filter((o) => o.text);
      if (opts.length < 2) {
        errors.push({
          questionId: q.id,
          field: "options",
          message: "Need at least 2 options with text",
        });
        continue;
      }
      const correct = opts.find((o) => o.id === q.correctSingle);
      if (!correct) {
        errors.push({
          questionId: q.id,
          field: "correct",
          message: "Mark the correct option",
        });
        continue;
      }
      builtQuestions.push({
        ...base,
        type: "single",
        options: opts.map((o) => o.text),
        correctAnswer: correct.text,
      });
      continue;
    }

    if (q.type === "multiple") {
      const opts = q.options
        .map((o) => ({ id: o.id, text: o.text.trim() }))
        .filter((o) => o.text);
      if (opts.length < 2) {
        errors.push({
          questionId: q.id,
          field: "options",
          message: "Need at least 2 options with text",
        });
        continue;
      }
      const correct = opts
        .filter((o) => q.correctMultiple.includes(o.id))
        .map((o) => o.text);
      if (correct.length === 0) {
        errors.push({
          questionId: q.id,
          field: "correct",
          message: "Mark at least one correct option",
        });
        continue;
      }
      builtQuestions.push({
        ...base,
        type: "multiple",
        options: opts.map((o) => o.text),
        correctAnswer: correct,
      });
      continue;
    }

    if (q.type === "truefalse") {
      if (q.correctBoolean !== "true" && q.correctBoolean !== "false") {
        errors.push({
          questionId: q.id,
          field: "correct",
          message: "Pick the correct answer",
        });
        continue;
      }
      builtQuestions.push({
        ...base,
        type: "truefalse",
        correctAnswer: q.correctBoolean === "true",
      });
      continue;
    }

    // short
    const answers = q.correctShort
      .map((a) => a.trim())
      .filter((a) => a.length > 0);
    if (answers.length === 0) {
      errors.push({
        questionId: q.id,
        field: "correct",
        message: "Provide at least one accepted answer",
      });
      continue;
    }
    builtQuestions.push({
      ...base,
      type: "short",
      correctAnswer: answers,
    });
  }

  if (errors.length > 0 || builtQuestions.length === 0) {
    return {
      ok: false,
      errors,
      totalPoints: 0,
      questionCount: 0,
    };
  }

  const passingScore = Math.min(
    100,
    Math.max(0, Math.floor(safeNumber(meta.passingScore, 70))),
  );
  const timeLimitRaw = meta.timeLimit.trim();
  const timeLimit = timeLimitRaw
    ? Math.max(1, Math.floor(safeNumber(timeLimitRaw, 0)))
    : undefined;

  const json: QuizJson = {
    version: 1,
    title: meta.title.trim(),
    description: meta.description.trim() || undefined,
    passingScore,
    shuffleQuestions: meta.shuffle,
    timeLimit,
    questions: builtQuestions,
  };

  return {
    ok: true,
    json,
    errors: [],
    totalPoints: builtQuestions.reduce((sum, q) => sum + q.points, 0),
    questionCount: builtQuestions.length,
  };
}

export function jsonToQuizDraft(json: QuizJson): {
  meta: QuizDraftMeta;
  questions: QuizDraftQuestions;
} {
  const questions: QuizQuestionDraft[] = json.questions.map((q) => {
    const draft: QuizQuestionDraft = {
      id: q.id || nextLocalId("q"),
      type: q.type,
      question: q.question,
      points: String(q.points ?? 1),
      explanation: q.explanation ?? "",
      options: [],
      correctSingle: "",
      correctMultiple: [],
      correctBoolean: "",
      correctShort: [],
    };
    if (q.type === "single") {
      draft.options = q.options.map((text) => ({
        id: nextLocalId("o"),
        text,
      }));
      const match = draft.options.find((o) => o.text === q.correctAnswer);
      draft.correctSingle = match?.id ?? "";
    } else if (q.type === "multiple") {
      const correctSet = new Set(q.correctAnswer);
      draft.options = q.options.map((text) => ({
        id: nextLocalId("o"),
        text,
      }));
      draft.correctMultiple = draft.options
        .filter((o) => correctSet.has(o.text))
        .map((o) => o.id);
    } else if (q.type === "truefalse") {
      draft.correctBoolean = q.correctAnswer ? "true" : "false";
    } else {
      draft.correctShort = [...q.correctAnswer];
    }
    return draft;
  });

  return {
    meta: {
      title: json.title,
      description: json.description ?? "",
      passingScore: String(json.passingScore ?? 70),
      shuffle: json.shuffleQuestions ?? false,
      timeLimit: json.timeLimit != null ? String(json.timeLimit) : "",
    },
    questions,
  };
}

export function validateQuizJsonString(text: string): {
  ok: boolean;
  data?: QuizJson;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : "parse error"}`,
    };
  }
  const result = quizJsonSchema.safeParse(parsed);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      error: first
        ? `${first.path.join(".") || "root"}: ${first.message}`
        : "Quiz JSON failed validation",
    };
  }
  return { ok: true, data: result.data };
}

// ──────────────────────────────────────────
// Subcomponents
// ──────────────────────────────────────────

const typeLabel: Record<QuizQuestionType, string> = {
  single: "Single choice",
  multiple: "Multiple choice",
  truefalse: "True / False",
  short: "Short answer",
};

function QuestionTypeSelect({
  value,
  onChange,
}: {
  value: QuizQuestionType;
  onChange: (v: QuizQuestionType) => void;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as QuizQuestionType)}
    >
      <SelectTrigger className="w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="single">Single choice</SelectItem>
        <SelectItem value="multiple">Multiple choice</SelectItem>
        <SelectItem value="truefalse">True / False</SelectItem>
        <SelectItem value="short">Short answer</SelectItem>
      </SelectContent>
    </Select>
  );
}

function OptionsEditor({
  question,
  onChange,
}: {
  question: QuizQuestionDraft;
  onChange: (next: QuizQuestionDraft) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Options
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange({
              ...question,
              options: [
                ...question.options,
                { id: nextLocalId("o"), text: "" },
              ],
            })
          }
          disabled={question.options.length >= 20}
        >
          <Plus className="mr-1 size-3" /> Add option
        </Button>
      </div>
      <div className="space-y-2">
        {question.options.map((opt) => {
          const isCorrectSingle =
            question.type === "single" && question.correctSingle === opt.id;
          const isCorrectMultiple =
            question.type === "multiple" &&
            question.correctMultiple.includes(opt.id);
          return (
            <div key={opt.id} className="flex items-center gap-2">
              {question.type === "single" ? (
                <button
                  type="button"
                  aria-label={
                    isCorrectSingle ? "Correct answer" : "Mark as correct"
                  }
                  onClick={() =>
                    onChange({ ...question, correctSingle: opt.id })
                  }
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 transition-colors hover:border-primary"
                  style={
                    isCorrectSingle
                      ? {
                          backgroundColor: "var(--primary)",
                          borderColor: "var(--primary)",
                          color: "var(--primary-foreground)",
                        }
                      : undefined
                  }
                >
                  {isCorrectSingle ? <CheckCircle2 className="size-3" /> : null}
                </button>
              ) : (
                <Checkbox
                  checked={isCorrectMultiple}
                  onCheckedChange={(checked) => {
                    const set = new Set(question.correctMultiple);
                    if (checked) set.add(opt.id);
                    else set.delete(opt.id);
                    onChange({
                      ...question,
                      correctMultiple: Array.from(set),
                    });
                  }}
                  aria-label="Mark option as correct"
                />
              )}
              <Input
                value={opt.text}
                onChange={(e) =>
                  onChange({
                    ...question,
                    options: question.options.map((o) =>
                      o.id === opt.id ? { ...o, text: e.target.value } : o,
                    ),
                  })
                }
                placeholder="Option text"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  const remaining = question.options.filter(
                    (o) => o.id !== opt.id,
                  );
                  onChange({
                    ...question,
                    options: remaining,
                    correctSingle:
                      question.correctSingle === opt.id
                        ? ""
                        : question.correctSingle,
                    correctMultiple: question.correctMultiple.filter(
                      (id) => id !== opt.id,
                    ),
                  });
                }}
                disabled={question.options.length <= 2}
                aria-label="Remove option"
              >
                <X className="size-4 text-destructive" />
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TrueFalseEditor({
  question,
  onChange,
}: {
  question: QuizQuestionDraft;
  onChange: (next: QuizQuestionDraft) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">
        Correct answer
      </Label>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant={question.correctBoolean === "true" ? "default" : "outline"}
          size="sm"
          onClick={() => onChange({ ...question, correctBoolean: "true" })}
        >
          True
        </Button>
        <Button
          type="button"
          variant={question.correctBoolean === "false" ? "default" : "outline"}
          size="sm"
          onClick={() => onChange({ ...question, correctBoolean: "false" })}
        >
          False
        </Button>
      </div>
    </div>
  );
}

function ShortAnswerEditor({
  question,
  onChange,
}: {
  question: QuizQuestionDraft;
  onChange: (next: QuizQuestionDraft) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Accepted answers (any match is correct)
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange({
              ...question,
              correctShort: [...question.correctShort, ""],
            })
          }
        >
          <Plus className="mr-1 size-3" /> Add
        </Button>
      </div>
      <div className="space-y-2">
        {question.correctShort.map((answer, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <Input
              value={answer}
              onChange={(e) =>
                onChange({
                  ...question,
                  correctShort: question.correctShort.map((a, i) =>
                    i === idx ? e.target.value : a,
                  ),
                })
              }
              placeholder="Accepted answer"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() =>
                onChange({
                  ...question,
                  correctShort: question.correctShort.filter(
                    (_, i) => i !== idx,
                  ),
                })
              }
              disabled={question.correctShort.length <= 1}
              aria-label="Remove answer"
            >
              <X className="size-4 text-destructive" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuestionCard({
  index,
  question,
  error,
  onChange,
  onRemove,
}: {
  index: number;
  question: QuizQuestionDraft;
  error?: string;
  onChange: (next: QuizQuestionDraft) => void;
  onRemove: () => void;
}) {
  return (
    <Card className={error ? "border-destructive" : undefined}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Q{index + 1}</Badge>
            <CardTitle className="text-sm">
              {typeLabel[question.type]}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <QuestionTypeSelect
              value={question.type}
              onChange={(t) =>
                onChange({ ...newQuizQuestionDraft(t), id: question.id })
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onRemove}
              aria-label="Remove question"
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor={`q-${question.id}-text`}>Question</Label>
          <Textarea
            id={`q-${question.id}-text`}
            value={question.question}
            onChange={(e) =>
              onChange({ ...question, question: e.target.value })
            }
            placeholder="What is the capital of France?"
            rows={2}
          />
        </div>

        {(question.type === "single" || question.type === "multiple") && (
          <OptionsEditor question={question} onChange={onChange} />
        )}
        {question.type === "truefalse" && (
          <TrueFalseEditor question={question} onChange={onChange} />
        )}
        {question.type === "short" && (
          <ShortAnswerEditor question={question} onChange={onChange} />
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`q-${question.id}-points`}>Points</Label>
            <Input
              id={`q-${question.id}-points`}
              type="number"
              min={0}
              value={question.points}
              onChange={(e) =>
                onChange({ ...question, points: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`q-${question.id}-exp`}>
              Explanation (optional)
            </Label>
            <Input
              id={`q-${question.id}-exp`}
              value={question.explanation}
              onChange={(e) =>
                onChange({ ...question, explanation: e.target.value })
              }
              placeholder="Shown after submission"
            />
          </div>
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}

// ──────────────────────────────────────────
// Public: manual editor
// ──────────────────────────────────────────

export interface QuizManualEditorProps {
  meta: QuizDraftMeta;
  questions: QuizDraftQuestions;
  onMetaChange: (next: QuizDraftMeta) => void;
  onQuestionsChange: (next: QuizDraftQuestions) => void;
  errors?: QuizBuildError[];
}

export function QuizManualEditor({
  meta,
  questions,
  onMetaChange,
  onQuestionsChange,
  errors,
}: QuizManualEditorProps) {
  const errorByQuestion = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const e of errors ?? []) {
      const list = m.get(e.questionId) ?? [];
      list.push(e.message);
      m.set(e.questionId, list);
    }
    return m;
  }, [errors]);

  const metaError = errorByQuestion.get("__meta__")?.[0];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Quiz settings</CardTitle>
          <CardDescription>
            Shown to learners before they start.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="quiz-meta-title">Quiz title</FieldLabel>
              <Input
                id="quiz-meta-title"
                value={meta.title}
                onChange={(e) =>
                  onMetaChange({ ...meta, title: e.target.value })
                }
                placeholder="JavaScript Basics"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="quiz-meta-desc">Description</FieldLabel>
              <Textarea
                id="quiz-meta-desc"
                value={meta.description}
                onChange={(e) =>
                  onMetaChange({ ...meta, description: e.target.value })
                }
                rows={2}
                placeholder="Optional short description"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="quiz-meta-pass">
                  Passing score (%)
                </FieldLabel>
                <Input
                  id="quiz-meta-pass"
                  type="number"
                  min={0}
                  max={100}
                  value={meta.passingScore}
                  onChange={(e) =>
                    onMetaChange({ ...meta, passingScore: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="quiz-meta-time">
                  Time limit (seconds, optional)
                </FieldLabel>
                <Input
                  id="quiz-meta-time"
                  type="number"
                  min={1}
                  value={meta.timeLimit}
                  onChange={(e) =>
                    onMetaChange({ ...meta, timeLimit: e.target.value })
                  }
                  placeholder="Untimed"
                />
              </Field>
              <Field>
                <FieldLabel>Options</FieldLabel>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={meta.shuffle}
                    onCheckedChange={(checked) =>
                      onMetaChange({ ...meta, shuffle: Boolean(checked) })
                    }
                  />
                  Shuffle questions
                </label>
              </Field>
            </div>
            {metaError && (
              <FieldDescription className="text-destructive">
                {metaError}
              </FieldDescription>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <Separator />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Questions</h3>
            <p className="text-xs text-muted-foreground">
              {questions.length} question{questions.length === 1 ? "" : "s"}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onQuestionsChange([...questions, newQuizQuestionDraft("single")])
            }
          >
            <Plus className="mr-1 size-3" /> Add question
          </Button>
        </div>

        {questions.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
            No questions yet. Click &ldquo;Add question&rdquo; to start.
          </p>
        ) : (
          <div className="space-y-3">
            {questions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                index={idx}
                question={q}
                error={errorByQuestion.get(q.id)?.join(" • ")}
                onChange={(next) =>
                  onQuestionsChange(
                    questions.map((row, i) => (i === idx ? next : row)),
                  )
                }
                onRemove={() =>
                  onQuestionsChange(questions.filter((_, i) => i !== idx))
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────
// Public: JSON editor (textarea + validation)
// ──────────────────────────────────────────

export interface QuizJsonEditorProps {
  value: string;
  onChange: (next: string) => void;
  error?: string;
  onFormat?: () => void;
  onCopyDemo?: () => void;
  demoCopied?: boolean;
}

export function QuizJsonEditor({
  value,
  onChange,
  error,
  onFormat,
  onCopyDemo,
  demoCopied,
}: QuizJsonEditorProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="quiz-json-text">Quiz JSON</Label>
        <div className="flex items-center gap-1">
          {onCopyDemo && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCopyDemo}
              title="Copy demo JSON to clipboard"
            >
              {demoCopied ? (
                <Check className="mr-1 size-3" />
              ) : (
                <Copy className="mr-1 size-3" />
              )}
              {demoCopied ? "Copied" : "Copy demo"}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onFormat}
            disabled={!value.trim()}
          >
            <Wand2 className="mr-1 size-3" /> Format
          </Button>
        </div>
      </div>
      <Textarea
        id="quiz-json-text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={20}
        className="font-mono text-xs"
        placeholder={JSON.stringify(QUIZ_JSON_DEMO, null, 2)}
      />
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Must match the quiz JSON schema. Use &ldquo;Copy demo&rdquo; to grab a
          working template.
        </p>
      )}
    </div>
  );
}
