import { z } from "zod";

export const createCheckoutSchema = z.object({
  courseId: z.string().min(1, "Course id is required"),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
