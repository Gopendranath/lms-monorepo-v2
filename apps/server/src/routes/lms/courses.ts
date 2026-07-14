import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { validate } from "../../middleware/validate.js";
import {
  commentCreateSchema,
  noteCreateSchema,
  noteUpdateSchema,
} from "@lms/types";
import * as courseController from "../../controllers/lms/course.controller.js";
import * as commentController from "../../controllers/lms/comment.controller.js";
import * as noteController from "../../controllers/lms/note.controller.js";

const router: IRouter = Router();

router.get("/", ...courseController.list);
router.get("/:id", courseController.preview);
router.get("/:id/view", requireAuth, courseController.view);
router.get(
  "/:courseId/content/:contentId",
  requireAuth,
  courseController.contentView,
);

router.post(
  "/:courseId/content/:contentId/progress",
  requireAuth,
  ...courseController.updateProgress,
);

router.post(
  "/:courseId/content/:contentId/quiz-scores",
  requireAuth,
  ...courseController.createQuizScore,
);

router.post(
  "/:courseId/content/:contentId/comments",
  requireAuth,
  validate(commentCreateSchema),
  commentController.create,
);

router.get(
  "/:courseId/content/:contentId/notes",
  requireAuth,
  noteController.list,
);
router.post(
  "/:courseId/content/:contentId/notes",
  requireAuth,
  validate(noteCreateSchema),
  noteController.create,
);

router.patch(
  "/notes/:noteId",
  requireAuth,
  validate(noteUpdateSchema),
  noteController.update,
);
router.delete("/notes/:noteId", requireAuth, noteController.remove);

export default router;
