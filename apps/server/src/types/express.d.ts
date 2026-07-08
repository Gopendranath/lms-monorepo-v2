import type { UserRole } from "@lms/types";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      user?: {
        id: string;
        name: string;
        email: string;
        image?: string | null;
        role?: UserRole | null;
      };
    }
  }
}

export {};
