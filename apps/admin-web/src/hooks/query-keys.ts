export const queryKeys = {
  courses: {
    all: ["courses"] as const,
    list: (filters: object) => ["courses", "list", filters] as const,
    detail: (id: string) => ["courses", "detail", id] as const,
  },
  sections: {
    all: (courseId: string) => ["courses", courseId, "sections"] as const,
    list: (courseId: string) =>
      ["courses", courseId, "sections", "list"] as const,
    detail: (courseId: string, sectionId: string) =>
      ["courses", courseId, "sections", sectionId] as const,
  },
  contents: {
    all: (courseId: string, sectionId: string) =>
      ["courses", courseId, "sections", sectionId, "contents"] as const,
    list: (courseId: string, sectionId: string, filters: object) =>
      [
        "courses",
        courseId,
        "sections",
        sectionId,
        "contents",
        "list",
        filters,
      ] as const,
    detail: (courseId: string, sectionId: string, contentId: string) =>
      [
        "courses",
        courseId,
        "sections",
        sectionId,
        "contents",
        contentId,
      ] as const,
    processing: (contentId: string) =>
      ["contents", contentId, "processing"] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters: object) => ["users", "list", filters] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  permissions: {
    all: ["permissions"] as const,
    users: (filters: object) => ["permissions", "users", filters] as const,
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
