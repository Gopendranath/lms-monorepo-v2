"use client";

import Link from "next/link";
import { Lock, PlayCircle } from "lucide-react";
import { Badge } from "@lms/ui/components/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lms/ui/components/accordion";
import type { CoursePreview } from "@/lib/types";

interface CourseCurriculumProps {
  courseId: string;
  sections: CoursePreview["sections"];
}

export function CourseCurriculum({
  courseId,
  sections,
}: CourseCurriculumProps) {
  return (
    <Accordion multiple className="rounded-lg border">
      {sections.map((section, idx) => {
        const lessonCount = section.contents.length;
        return (
          <AccordionItem key={section.id} value={section.id} className="px-4">
            <AccordionTrigger className="hover:no-underline hover:bg-muted/30">
              <div className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-semibold">
                  {idx + 1}
                </div>
                <div className="flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{section.title}</span>
                    {!section.isPublic ? (
                      <Badge variant="outline" className="text-xs">
                        <Lock className="mr-1 size-3" />
                        Locked
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs font-normal text-muted-foreground">
                    {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"}
                  </p>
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
                        {section.isPublic ? (
                          <PlayCircle className="size-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="flex-1 truncate">{content.title}</span>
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
                          href={`/courses/${courseId}/content/${content.id}`}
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
    </Accordion>
  );
}
