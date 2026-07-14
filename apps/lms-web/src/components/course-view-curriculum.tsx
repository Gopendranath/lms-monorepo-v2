"use client";

import Link from "next/link";
import { CheckCircle2, Circle, Lock, PlayCircle } from "lucide-react";
import { Badge } from "@lms/ui/components/badge";
import { Progress } from "@lms/ui/components/progress";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lms/ui/components/accordion";
import type { CourseView } from "@/lib/types";

interface CourseViewCurriculumProps {
  courseId: string;
  sections: CourseView["sections"];
}

export function CourseViewCurriculum({
  courseId,
  sections,
}: CourseViewCurriculumProps) {
  return (
    <Accordion multiple className="rounded-lg border">
      {sections.map((section, idx) => {
        const { completed, total, percent } = section.progress;
        return (
          <AccordionItem key={section.id} value={section.id} className="px-4">
            <AccordionTrigger className="hover:no-underline hover:bg-muted/30">
              <div className="flex w-full items-start gap-3 pr-2">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-semibold">
                  {idx + 1}
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{section.title}</span>
                    {!section.isPublic ? (
                      <Badge variant="outline" className="text-xs">
                        <Lock className="mr-1 size-3" />
                        Locked
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <Progress value={percent} className="h-1.5 max-w-[160px]" />
                    <span className="text-xs font-normal text-muted-foreground">
                      {completed}/{total} {total === 1 ? "lesson" : "lessons"}
                      {" · "}
                      {percent}%
                    </span>
                  </div>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              {section.description ? (
                <p className="mb-3 text-sm text-muted-foreground">
                  {section.description}
                </p>
              ) : null}
              {section.contents.length > 0 ? (
                <div className="space-y-2">
                  {section.contents.map((content) => {
                    const rowInner = (
                      <>
                        {content.completed ? (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : section.isPublic ? (
                          <PlayCircle className="size-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span
                          className={
                            content.completed
                              ? "flex-1 truncate text-muted-foreground line-through"
                              : "flex-1 truncate"
                          }
                        >
                          {content.title}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {content.type}
                        </Badge>
                      </>
                    );
                    const baseRow =
                      "flex items-center gap-3 rounded-md border bg-muted/30 px-3 py-2 text-sm";
                    if (section.isPublic) {
                      return (
                        <Link
                          key={content.id}
                          href={`/my-courses/${courseId}/content/${content.id}`}
                          className={`${baseRow} transition-colors hover:bg-muted/60 no-underline hover:no-underline`}
                        >
                          {rowInner}
                        </Link>
                      );
                    }
                    return (
                      <div key={content.id} className={`${baseRow} opacity-60`}>
                        {rowInner}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No lessons in this section.
                </p>
              )}
            </AccordionContent>
          </AccordionItem>
        );
      })}
      {sections.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
          <Circle className="size-5" />
          This course has no sections yet.
        </div>
      ) : null}
    </Accordion>
  );
}
