import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import {
  publicListCoursesQuerySchema,
  progressUpdateSchema,
  quizScoreCreateSchema,
} from "@lms/types";
import * as courseService from "../../services/lms/course.service.js";

export const list: RequestHandler[] = [
  validate(publicListCoursesQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, search } = req.query as unknown as {
      page?: number;
      limit?: number;
      search?: string;
    };
    const result = await courseService.listPublishedCourses({
      page,
      limit,
      search,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const preview: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.getPublishedCoursePreview(
      req.params.id as string,
    );
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);

export const view: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const data = await courseService.getCourseView({
      userId,
      courseId: req.params.id as string,
    });
    res.status(200).json({ success: true, data });
  },
);

export const contentView: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const data = await courseService.getContentView({
      userId,
      courseId: req.params.courseId as string,
      contentId: req.params.contentId as string,
    });
    res.status(200).json({ success: true, data });
  },
);

export const updateProgress: RequestHandler[] = [
  validate(progressUpdateSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const { completed, score } = req.body as {
      completed: boolean;
      score?: number | null;
    };
    const result = await courseService.setContentProgress({
      userId,
      courseId: req.params.courseId as string,
      contentId: req.params.contentId as string,
      completed,
      score,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const createQuizScore: RequestHandler[] = [
  validate(quizScoreCreateSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const body = req.body as {
      score: number;
      totalPoints: number;
      earnedPoints: number;
      passed: boolean;
      answers: Array<{
        questionId: string;
        questionType: string;
        correct: boolean;
        earned: number;
        possible: number;
      }>;
    };
    const result = await courseService.recordQuizAttempt({
      userId,
      courseId: req.params.courseId as string,
      contentId: req.params.contentId as string,
      score: body.score,
      totalPoints: body.totalPoints,
      earnedPoints: body.earnedPoints,
      passed: body.passed,
      answers: body.answers,
    });
    res.status(201).json({ success: true, data: result });
  }),
];
