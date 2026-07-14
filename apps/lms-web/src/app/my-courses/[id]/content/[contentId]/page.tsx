import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Separator } from "@lms/ui/components/separator";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireSession } from "@/lib/session";
import { VideoContentView } from "@/components/video-content-view";
import { TextContentView } from "@/components/text-content-view";
import { QuizContentView } from "@/components/quiz-content-view";
import { CapstoneContentView } from "@/components/capstone-content-view";
import { SupplementaryContentView } from "@/components/supplementary-content-view";
import { OtherContentView } from "@/components/other-content-view";
import { ContentPlaceholder } from "@/components/content-placeholder";
import { ContentSidebar } from "@/components/content-sidebar";
import { ContentComments } from "@/components/content-comments";
import type { ContentView } from "@/lib/types";

interface MyCourseContentPageProps {
  params: Promise<{ id: string; contentId: string }>;
}

const EDITOR_ROLES = new Set(["maintainer", "superadmin", "admin"]);

export default async function MyCourseContentPage({
  params,
}: MyCourseContentPageProps) {
  const session = await requireSession();
  const { id: courseId, contentId } = await params;

  let data: ContentView;
  try {
    data = await serverFetch<ContentView>(
      `/lms/courses/${courseId}/content/${contentId}`,
    );
  } catch (err) {
    if (
      err instanceof ServerApiError &&
      (err.status === 404 || err.status === 403)
    ) {
      notFound();
    }
    throw err;
  }

  const canEditTimestamps = EDITOR_ROLES.has(session.user.role);

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2"
        render={<Link href={`/my-courses/${courseId}`} />}
      >
        <ArrowLeft className="mr-1.5 size-4" />
        Back to course
      </Button>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <ContentBody data={data} canEditTimestamps={canEditTimestamps} />

          <Separator />

          <ContentComments
            contentId={data.content.id}
            comments={data.comments}
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Course
            </p>
            <p className="truncate text-sm font-medium">{data.course.title}</p>
            <p className="text-xs text-muted-foreground">
              Section: {data.section.title}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">Contents</h2>
            <Badge variant="outline" className="ml-auto text-[10px]">
              {data.sidebar.reduce((n, s) => n + s.contents.length, 0)}
            </Badge>
          </div>
          <ContentSidebar courseId={courseId} sidebar={data.sidebar} />
        </aside>
      </div>
    </div>
  );
}

function ContentBody({
  data,
  canEditTimestamps,
}: {
  data: ContentView;
  canEditTimestamps: boolean;
}) {
  switch (data.content.type) {
    case "Video":
      return data.content.video ? (
        <VideoContentView
          contentId={data.content.id}
          title={data.content.title}
          description={data.content.description}
          video={data.content.video}
          timelines={data.content.timelines}
          canEditTimestamps={canEditTimestamps}
        />
      ) : (
        <ContentPlaceholder
          title={data.content.title}
          description={data.content.description}
          type={data.content.type}
        />
      );
    case "Text":
      return <TextContentView content={data.content} />;
    case "Quiz":
      return <QuizContentView content={data.content} />;
    case "Capstone":
      return <CapstoneContentView content={data.content} />;
    case "Supplementary":
      return <SupplementaryContentView content={data.content} />;
    case "Other":
      return <OtherContentView content={data.content} />;
    default:
      return (
        <ContentPlaceholder
          title={data.content.title}
          description={data.content.description}
          type={data.content.type}
        />
      );
  }
}
