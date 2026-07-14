import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

export const contentTypes = [
  "Video",
  "Text",
  "Quiz",
  "Capstone",
  "Supplementary",
  "Other",
] as const;

export type ContentType = (typeof contentTypes)[number];

export interface FileDescriptor {
  filename: string;
  size: string;
  filetype: string;
  url: string;
}

export interface VideoMaterial extends FileDescriptor {
  id: string;
}

export interface LanguageLink {
  id: string;
  language: string;
  url: string;
}

export interface VideoContent {
  contentId: string;
  source: string | null;
  playlist: string | null;
  thumbnail: string | null;
  thumbnailSize: number | null;
  size: number | null;
  sprite: string | null;
  spriteVtt: string | null;
  materials: VideoMaterial[];
  subtitles: LanguageLink[];
  transcriptions: LanguageLink[];
}

export interface CapstoneContent {
  contentId: string;
  configUrl: string | null;
  attachments: (FileDescriptor & { id: string })[];
}

export interface TimelineEntry {
  id: string;
  title: string;
  start: string;
  end: string;
}

export interface HeatmapEntry {
  id: string;
  time: number;
  value: number;
}

export interface ContentItem {
  id: string;
  sectionId: string;
  title: string;
  description: string | null;
  type: ContentType;
  order: number;
  textUrl: string | null;
  quizUrl: string | null;
  markdownUrl: string | null;
  attempts: number | null;
  createdAt: string;
  updatedAt: string;
  video: VideoContent | null;
  capstone: CapstoneContent | null;
  timelines: TimelineEntry[];
  heatmap: HeatmapEntry[];
  supplements: (FileDescriptor & { id: string })[];
  others: (FileDescriptor & { id: string })[];
  _count: { comments: number; scores: number; notes: number; progress: number };
}

export interface PaginatedContents {
  content: ContentItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ContentListFilters {
  page?: number;
  limit?: number;
  type?: ContentType | "all";
  search?: string;
}

export interface TimelineInput {
  title: string;
  start: string;
  end: string;
}

export interface CreateContentInputBase {
  title: string;
  description?: string;
  order?: number;
}

export type CreateContentInput =
  | (CreateContentInputBase & {
      type: "Video";
      video?: {
        source?: string;
        playlist?: string;
        thumbnail?: string;
        thumbnailSize?: number;
        size?: number;
        materials?: FileDescriptor[];
        subtitles?: { language: string; url: string }[];
        transcriptions?: { language: string; url: string }[];
      };
      timelines?: TimelineInput[];
      heatmap?: { time: number; value: number }[];
    })
  | (CreateContentInputBase & {
      type: "Text";
      textUrl: string;
      markdownUrl?: string;
    })
  | (CreateContentInputBase & {
      type: "Quiz";
      quizUrl: string;
      markdownUrl?: string;
      attempts?: number;
    })
  | (CreateContentInputBase & {
      type: "Capstone";
      markdownUrl?: string;
      capstone?: { configUrl?: string; attachments?: FileDescriptor[] };
    })
  | (CreateContentInputBase & {
      type: "Supplementary";
      markdownUrl?: string;
      supplements?: FileDescriptor[];
    })
  | (CreateContentInputBase & {
      type: "Other";
      markdownUrl?: string;
      others?: FileDescriptor[];
    });

export interface UpdateContentInput {
  title?: string;
  description?: string | null;
  order?: number;
  textUrl?: string | null;
  quizUrl?: string | null;
  markdownUrl?: string | null;
  attempts?: number | null;
  video?: {
    source?: string | null;
    playlist?: string | null;
    thumbnail?: string | null;
    thumbnailSize?: number | null;
    size?: number | null;
    materials?: FileDescriptor[];
    subtitles?: { language: string; url: string }[];
    transcriptions?: { language: string; url: string }[];
  };
  capstone?: { configUrl?: string | null; attachments?: FileDescriptor[] };
  timelines?: TimelineInput[];
  heatmap?: { time: number; value: number }[];
  supplements?: FileDescriptor[];
  others?: FileDescriptor[];
}

export function useContents(
  courseId: string | undefined,
  sectionId: string | undefined,
  filters: ContentListFilters = {},
  initialData?: PaginatedContents,
) {
  return useQuery({
    queryKey:
      courseId && sectionId
        ? queryKeys.contents.list(courseId, sectionId, filters)
        : ["contents", "disabled"],
    queryFn: () =>
      api(
        `/admin/courses/${courseId}/sections/${sectionId}/contents`,
      ).get<PaginatedContents>({
        page: filters.page,
        limit: filters.limit,
        type: filters.type && filters.type !== "all" ? filters.type : undefined,
        search: filters.search,
      }),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
    initialData,
    enabled: Boolean(courseId && sectionId),
  });
}

export function useContent(
  courseId: string | undefined,
  sectionId: string | undefined,
  contentId: string | undefined,
  initialData?: ContentItem,
) {
  return useQuery({
    queryKey:
      courseId && sectionId && contentId
        ? queryKeys.contents.detail(courseId, sectionId, contentId)
        : ["content", "disabled"],
    queryFn: () => api(`/admin/content/${contentId}`).get<ContentItem>(),
    staleTime: 5 * 60 * 1000,
    initialData,
    enabled: Boolean(courseId && sectionId && contentId),
  });
}

export function useCreateContent(courseId: string, sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateContentInput) =>
      api(
        `/admin/courses/${courseId}/sections/${sectionId}/contents`,
      ).post<ContentItem>(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      toast.success("Content created");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpdateContent(courseId: string, sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      contentId,
      data,
    }: {
      contentId: string;
      data: UpdateContentInput;
    }) => api(`/admin/content/${contentId}`).patch<ContentItem>(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.detail(
          courseId,
          sectionId,
          variables.contentId,
        ),
      });
      toast.success("Content updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteContent(courseId: string, sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contentId: string) =>
      api(`/admin/content/${contentId}`).delete(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      toast.success("Content deleted");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteUpload() {
  return useMutation({
    mutationFn: (url: string) =>
      api("/admin/uploads").delete<{
        deleted: number;
        failed: number;
        skipped: boolean;
      }>({ url }),
  });
}

export type MoveDirection = "up" | "down" | "top" | "bottom";

export function useMoveContent(courseId: string, sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      contentId,
      direction,
    }: {
      contentId: string;
      direction: MoveDirection;
    }) =>
      api(`/admin/content/${contentId}/move`).post<
        { id: string; order: number }[]
      >({ direction }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useReorderContents(courseId: string, sectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      api(
        `/admin/courses/${courseId}/sections/${sectionId}/contents/reorder`,
      ).post<{ id: string; order: number }[]>({ orderedIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
