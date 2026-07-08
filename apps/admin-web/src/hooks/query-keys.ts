export const queryKeys = {
  courses: {
    all: ["courses"] as const,
    list: (filters: object) => ["courses", "list", filters] as const,
    detail: (id: string) => ["courses", "detail", id] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters: object) => ["users", "list", filters] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  enrollments: {
    all: ["enrollments"] as const,
    list: (filters: object) => ["enrollments", "list", filters] as const,
  },
  roles: {
    all: ["roles"] as const,
    list: () => ["roles", "list"] as const,
  },
  analytics: {
    all: ["analytics"] as const,
    overview: () => ["analytics", "overview"] as const,
  },
  settings: {
    all: ["settings"] as const,
    detail: () => ["settings", "detail"] as const,
  },
};
