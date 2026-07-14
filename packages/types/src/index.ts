import { z } from "zod";

export { z };

export type Infer<T extends z.ZodTypeAny> = z.infer<T>;

export type InferInput<T extends z.ZodTypeAny> = z.input<T>;

export type InferOutput<T extends z.ZodTypeAny> = z.output<T>;

export * from "./errors.js";
export * from "./schemas/base.js";
export * from "./schemas/user.js";
export * from "./schemas/course.js";
export * from "./schemas/permission.js";
export * from "./schemas/content.js";
export * from "./schemas/quiz.js";
export * from "./schemas/video.js";
export * from "./schemas/enrollment.js";
export * from "./schemas/public-course.js";
export * from "./schemas/payment.js";
export * from "./schemas/note.js";
export * from "./schemas/comment.js";
export * from "./schemas/progress.js";
