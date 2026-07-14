"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CircleDot,
  Clock,
  Loader2,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Label } from "@lms/ui/components/label";
import { MarkdownView } from "@/components/markdown-view";
import { MarkCompleteButton } from "@/components/mark-complete-button";
import { useCreateQuizScore } from "@/hooks/use-progress";
import { quizJsonSchema, type QuizJson } from "@lms/types";
import type { ContentView } from "@/lib/types";

interface QuizContentViewProps {
  content: ContentView["content"];
}

type AnswerValue =
  | { kind: "single"; value: string }
  | { kind: "multiple"; value: string[] }
  | { kind: "truefalse"; value: boolean | null }
  | { kind: "short"; value: string };

interface AttemptResult {
  answers: Array<{
    questionId: string;
    questionType: string;
    correct: boolean;
    earned: number;
    possible: number;
  }>;
  earnedPoints: number;
  totalPoints: number;
  percent: number;
  passed: boolean;
}

export function QuizContentView({ content }: QuizContentViewProps) {
  const router = useRouter();
  const [quiz, setQuiz] = useState<QuizJson | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const createScore = useCreateQuizScore(content.id);

  useEffect(() => {
    if (!content.quizUrl) {
      setLoadError("This quiz has no questions attached.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    fetch(content.quizUrl, { credentials: "omit" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch (err) {
          throw new Error(
            err instanceof Error ? err.message : "Quiz JSON is malformed",
          );
        }
        const validation = quizJsonSchema.safeParse(parsed);
        if (!validation.success) {
          throw new Error(
            validation.error.issues.map((i) => i.message).join(", "),
          );
        }
        setQuiz(validation.data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [content.quizUrl]);

  const totalPoints = useMemo(
    () => quiz?.questions.reduce((sum, q) => sum + (q.points ?? 1), 0) ?? 0,
    [quiz],
  );

  const setAnswer = (qid: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [qid]: value }));
  };

  const reset = () => {
    setAnswers({});
    setResult(null);
  };

  const submit = async () => {
    if (!quiz) return;
    const graded: AttemptResult["answers"] = [];
    let earnedPoints = 0;
    for (const q of quiz.questions) {
      const a = answers[q.id];
      const possible = q.points ?? 1;
      if (q.type === "single") {
        const v = a?.kind === "single" ? a.value : null;
        const correct = v != null && v === q.correctAnswer;
        const earned = correct ? possible : 0;
        earnedPoints += earned;
        graded.push({
          questionId: q.id,
          questionType: q.type,
          correct,
          earned,
          possible,
        });
      } else if (q.type === "multiple") {
        const chosen = new Set(
          a?.kind === "multiple" ? a.value : ([] as string[]),
        );
        const correctSet = new Set(q.correctAnswer);
        const matches =
          chosen.size === correctSet.size &&
          [...chosen].every((c) => correctSet.has(c));
        const earned = matches ? possible : 0;
        earnedPoints += earned;
        graded.push({
          questionId: q.id,
          questionType: q.type,
          correct: matches,
          earned,
          possible,
        });
      } else if (q.type === "truefalse") {
        const v = a?.kind === "truefalse" ? a.value : null;
        const correct = v != null && v === q.correctAnswer;
        const earned = correct ? possible : 0;
        earnedPoints += earned;
        graded.push({
          questionId: q.id,
          questionType: q.type,
          correct,
          earned,
          possible,
        });
      } else if (q.type === "short") {
        const v = (a?.kind === "short" ? a.value : "").trim().toLowerCase();
        const correct =
          v.length > 0 &&
          q.correctAnswer.some((acc) => acc.trim().toLowerCase() === v);
        const earned = correct ? possible : 0;
        earnedPoints += earned;
        graded.push({
          questionId: q.id,
          questionType: q.type,
          correct,
          earned,
          possible,
        });
      }
    }
    const percent =
      totalPoints === 0 ? 0 : Math.round((earnedPoints / totalPoints) * 100);
    const passed = percent >= (quiz.passingScore ?? 0);
    const attempt: AttemptResult = {
      answers: graded,
      earnedPoints,
      totalPoints,
      percent,
      passed,
    };
    setResult(attempt);

    try {
      await createScore.mutateAsync({
        score: percent,
        totalPoints,
        earnedPoints,
        passed,
        answers: graded,
      });
      if (passed) {
        // The server already flipped ``progress.completed = true``;
        // refresh the page so the badge / sidebar update.
        router.refresh();
      }
    } catch {
      // The toast is handled by the hook; the local result still
      // shows so the user can see their score.
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Loading quiz…
        </div>
      </div>
    );
  }

  if (loadError || !quiz) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Failed to load quiz</p>
            <p className="text-xs text-destructive/80">
              {loadError ?? "Quiz not available."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>
        {quiz.description ? (
          <p className="text-sm text-muted-foreground">{quiz.description}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="outline">
            {quiz.questions.length}{" "}
            {quiz.questions.length === 1 ? "question" : "questions"}
          </Badge>
          <Badge variant="outline">
            {totalPoints} {totalPoints === 1 ? "point" : "points"}
          </Badge>
          <Badge variant="outline">Pass at {quiz.passingScore ?? 0}%</Badge>
          {quiz.timeLimit ? (
            <Badge variant="outline">
              <Clock className="mr-1 size-3" />
              {Math.round(quiz.timeLimit / 60)} min
            </Badge>
          ) : null}
          {content.attempts != null ? (
            <Badge variant="outline">
              {content.attempts}{" "}
              {content.attempts === 1 ? "attempt" : "attempts"} allowed
            </Badge>
          ) : null}
        </div>
      </div>

      {content.markdownUrl ? (
        <Card>
          <CardContent className="pt-4">
            <MarkdownView url={content.markdownUrl} />
          </CardContent>
        </Card>
      ) : null}

      {content.quizScores.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Past attempts</CardTitle>
            <CardDescription>
              {content.quizScores.length}{" "}
              {content.quizScores.length === 1 ? "attempt" : "attempts"}{" "}
              recorded.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5 text-sm">
              {content.quizScores.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-1.5"
                >
                  <span className="text-muted-foreground">
                    {new Date(s.createdAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span className="font-mono text-xs font-medium">
                    {Math.round(s.score)}%
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {quiz.questions.map((q, idx) => (
          <QuestionCard
            key={q.id}
            index={idx + 1}
            question={q}
            answer={answers[q.id]}
            onChange={(v) => setAnswer(q.id, v)}
            result={result}
          />
        ))}
      </div>

      {result ? (
        <Card
          className={
            result.passed
              ? "border-emerald-200 bg-emerald-50"
              : "border-amber-200 bg-amber-50"
          }
        >
          <CardContent className="space-y-2 pt-4">
            <div className="flex items-center gap-2">
              {result.passed ? (
                <CheckCircle2 className="size-5 text-emerald-600" />
              ) : (
                <XCircle className="size-5 text-amber-600" />
              )}
              <h3 className="text-base font-semibold">
                {result.passed ? "Quiz passed" : "Quiz not passed"}
              </h3>
            </div>
            <p className="text-sm">
              You scored {result.earnedPoints} / {result.totalPoints} points (
              {result.percent}%). Passing score is {quiz.passingScore ?? 0}%.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={reset}>
              <RotateCcw className="mr-1.5 size-3" />
              Retake quiz
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex items-center justify-end">
          <Button
            type="button"
            onClick={submit}
            disabled={createScore.isPending}
          >
            {createScore.isPending ? (
              <Loader2 className="mr-1.5 size-3 animate-spin" />
            ) : (
              <Send className="mr-1.5 size-3" />
            )}
            Submit quiz
          </Button>
        </div>
      )}

      <div className="flex items-center justify-end">
        <MarkCompleteButton
          contentId={content.id}
          completed={content.progress?.completed ?? false}
          completedAt={content.progress?.completedAt ?? null}
        />
      </div>
    </div>
  );
}

function QuestionCard({
  index,
  question,
  answer,
  onChange,
  result,
}: {
  index: number;
  question: QuizJson["questions"][number];
  answer: AnswerValue | undefined;
  onChange: (next: AnswerValue) => void;
  result: AttemptResult | null;
}) {
  const graded = result?.answers.find((a) => a.questionId === question.id);
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base font-medium">
            <span className="mr-2 text-muted-foreground">Q{index}.</span>
            {question.question}
          </CardTitle>
          <Badge variant="outline" className="shrink-0">
            {question.points ?? 1} pt
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {question.type === "single" ? (
          <SingleChoice
            options={question.options}
            value={answer?.kind === "single" ? answer.value : null}
            correctAnswer={question.correctAnswer}
            reveal={!!result}
            onChange={(v) => onChange({ kind: "single", value: v })}
          />
        ) : null}
        {question.type === "multiple" ? (
          <MultipleChoice
            options={question.options}
            value={
              answer?.kind === "multiple" ? answer.value : ([] as string[])
            }
            correctAnswer={question.correctAnswer}
            reveal={!!result}
            onChange={(v) => onChange({ kind: "multiple", value: v })}
          />
        ) : null}
        {question.type === "truefalse" ? (
          <TrueFalse
            value={answer?.kind === "truefalse" ? answer.value : null}
            correctAnswer={question.correctAnswer}
            reveal={!!result}
            onChange={(v) => onChange({ kind: "truefalse", value: v })}
          />
        ) : null}
        {question.type === "short" ? (
          <ShortAnswer
            value={answer?.kind === "short" ? answer.value : ""}
            onChange={(v) => onChange({ kind: "short", value: v })}
          />
        ) : null}
        {result && question.explanation ? (
          <p className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            {question.explanation}
          </p>
        ) : null}
        {graded && !graded.correct && result ? (
          <p className="text-xs text-amber-700">
            Incorrect — 0 / {graded.possible} pt
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SingleChoice({
  options,
  value,
  correctAnswer,
  reveal,
  onChange,
}: {
  options: string[];
  value: string | null;
  correctAnswer: string;
  reveal: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      {options.map((opt) => {
        const selected = value === opt;
        const isCorrect = reveal && opt === correctAnswer;
        const isWrong = reveal && selected && opt !== correctAnswer;
        return (
          <button
            type="button"
            key={opt}
            onClick={() => onChange(opt)}
            disabled={reveal}
            className={[
              "flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors",
              isCorrect
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : isWrong
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : selected
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/60",
            ].join(" ")}
          >
            {isCorrect ? (
              <CheckCircle2 className="size-4 text-emerald-600" />
            ) : isWrong ? (
              <XCircle className="size-4 text-rose-600" />
            ) : selected ? (
              <CircleDot className="size-4 text-primary" />
            ) : (
              <CircleDot className="size-4 text-muted-foreground/40" />
            )}
            <span>{opt}</span>
          </button>
        );
      })}
    </div>
  );
}

function MultipleChoice({
  options,
  value,
  correctAnswer,
  reveal,
  onChange,
}: {
  options: string[];
  value: string[];
  correctAnswer: string[];
  onChange: (v: string[]) => void;
  reveal: boolean;
}) {
  const correctSet = new Set(correctAnswer);
  const toggle = (opt: string) => {
    const set = new Set(value);
    if (set.has(opt)) set.delete(opt);
    else set.add(opt);
    onChange([...set]);
  };
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
        Select all that apply
      </Label>
      {options.map((opt) => {
        const selected = value.includes(opt);
        const isCorrect = reveal && correctSet.has(opt);
        const isWrong = reveal && selected && !correctSet.has(opt);
        return (
          <button
            type="button"
            key={opt}
            onClick={() => toggle(opt)}
            disabled={reveal}
            className={[
              "flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors",
              isCorrect
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : isWrong
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : selected
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/60",
            ].join(" ")}
          >
            {isCorrect ? (
              <CheckCircle2 className="size-4 text-emerald-600" />
            ) : isWrong ? (
              <XCircle className="size-4 text-rose-600" />
            ) : selected ? (
              <CircleDot className="size-4 text-primary" />
            ) : (
              <CircleDot className="size-4 text-muted-foreground/40" />
            )}
            <span>{opt}</span>
          </button>
        );
      })}
    </div>
  );
}

function TrueFalse({
  value,
  correctAnswer,
  reveal,
  onChange,
}: {
  value: boolean | null;
  correctAnswer: boolean;
  reveal: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex gap-2">
      {[true, false].map((opt) => {
        const selected = value === opt;
        const isCorrect = reveal && opt === correctAnswer;
        const isWrong = reveal && selected && opt !== correctAnswer;
        return (
          <button
            type="button"
            key={String(opt)}
            onClick={() => onChange(opt)}
            disabled={reveal}
            className={[
              "flex flex-1 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors",
              isCorrect
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : isWrong
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : selected
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/60",
            ].join(" ")}
          >
            {opt ? "True" : "False"}
          </button>
        );
      })}
    </div>
  );
}

function ShortAnswer({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label
        htmlFor="short-answer"
        className="text-[11px] uppercase tracking-wide text-muted-foreground"
      >
        Your answer
      </Label>
      <input
        id="short-answer"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type your answer…"
        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
    </div>
  );
}
