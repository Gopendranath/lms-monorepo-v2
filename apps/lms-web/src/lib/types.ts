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

export interface CourseViewContent extends PreviewContent {
  completed: boolean;
}

export interface CourseViewSection extends Omit<PreviewSection, "contents"> {
  contents: CourseViewContent[];
  progress: { completed: number; total: number; percent: number };
}

export interface CourseView {
  id: string;
  title: string;
  description: string;
  coverImage: string | null;
  thumbnail: string | null;
  author: { id: string; name: string; image: string | null };
  enrollment: { status: string; progress: number };
  progress: { completed: number; total: number; percent: number };
  sections: CourseViewSection[];
}

export interface ContentViewFile {
  id: string;
  filename: string | null;
  size: string | null;
  filetype: string | null;
  url: string;
}

export interface ContentViewSubtitle {
  language: string;
  url: string;
}

export interface ContentViewVideo {
  source: string | null;
  playlist: string | null;
  thumbnail: string | null;
  size: number | null;
  sprite: string | null;
  spriteVtt: string | null;
  materials: ContentViewFile[];
  subtitles: ContentViewSubtitle[];
  transcriptions: ContentViewSubtitle[];
}

export interface ContentViewCommentReply {
  id: string;
  text: string;
  createdAt: string;
  user: { id: string; name: string; image: string | null };
}

export interface ContentViewComment extends ContentViewCommentReply {
  replies: ContentViewCommentReply[];
}

export interface ContentViewSidebarContent extends PreviewContent {
  completed: boolean;
}

export interface ContentViewSidebarSection {
  id: string;
  title: string;
  order: number;
  contents: ContentViewSidebarContent[];
}

export interface ContentNote {
  id: string;
  contentId: string;
  userId: string;
  text: string;
  timestampSec: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentViewTimeline {
  title: string;
  start: string;
  end: string;
}

export interface ContentView {
  course: { id: string; title: string };
  section: { id: string; title: string };
  content: {
    id: string;
    sectionId: string;
    title: string;
    description: string | null;
    type: string;
    order: number;
    createdAt: string;
    textUrl: string | null;
    markdownUrl: string | null;
    quizUrl: string | null;
    attempts: number | null;
    timelines: ContentViewTimeline[];
    video: ContentViewVideo | null;
    capstone: {
      configUrl: string | null;
      attachments: ContentViewFile[];
    } | null;
    supplements: ContentViewFile[];
    others: ContentViewFile[];
    quizScores: ContentViewQuizScore[];
    progress: {
      completed: boolean;
      completedAt: string | null;
      score: number | null;
    } | null;
  };
  comments: ContentViewComment[];
  sidebar: ContentViewSidebarSection[];
}

export interface ContentViewQuizScore {
  id: string;
  score: number;
  createdAt: string;
}
