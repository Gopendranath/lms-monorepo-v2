export interface PublishedCourseSummary {
  id: string;
  title: string;
  description: string;
  thumbnail: string | null;
  price: number;
  _count: { sections: number; enrollments: number };
}

export interface PaginatedPublishedCourses {
  courses: PublishedCourseSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface PreviewContent {
  id: string;
  title: string;
  type: string;
  order: number;
}

export interface PreviewSection {
  id: string;
  title: string;
  description: string | null;
  order: number;
  isPublic: boolean;
  contents: PreviewContent[];
}

export interface CoursePreview {
  id: string;
  title: string;
  description: string;
  coverImage: string | null;
  thumbnail: string | null;
  price: number;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; image: string | null };
  _count: { sections: number; enrollments: number };
  sections: PreviewSection[];
}
