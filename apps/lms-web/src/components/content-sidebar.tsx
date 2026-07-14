"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { Badge } from "@lms/ui/components/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lms/ui/components/accordion";
import { cn } from "@lms/ui/lib/utils";
import type { ContentViewSidebarSection } from "@/lib/types";

interface ContentSidebarProps {
  courseId: string;
  sidebar: ContentViewSidebarSection[];
}

export function ContentSidebar({ courseId, sidebar }: ContentSidebarProps) {
  const pathname = usePathname();
  const activeContentId = pathname?.match(
    /\/my-courses\/[^/]+\/content\/([^/]+)/,
  )?.[1];

  const defaultOpenValues = sidebar
    .filter(
      (s) =>
        s.contents.some((c) => c.id === activeContentId) ||
        s.contents.length > 0,
    )
    .map((s) => s.id);

  return (
    <Accordion
      defaultValue={defaultOpenValues}
      multiple
      className="rounded-lg border"
    >
      {sidebar.map((section, idx) => (
        <AccordionItem key={section.id} value={section.id} className="px-4">
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-md bg-muted text-xs font-semibold">
                {idx + 1}
              </span>
              <span className="font-medium">{section.title}</span>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            {section.contents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No contents in this section.
              </p>
            ) : (
              <div className="space-y-1">
                {section.contents.map((content) => {
                  const isActive = content.id === activeContentId;
                  return (
                    <Link
                      key={content.id}
                      href={`/my-courses/${courseId}/content/${content.id}`}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm no-underline hover:no-underline",
                        isActive
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-muted/50",
                      )}
                    >
                      {content.completed ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <ChevronDown className="size-3.5 shrink-0 rotate-[-90deg] text-muted-foreground" />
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
                      <Badge variant="outline" className="text-[10px]">
                        {content.type}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      ))}
      {sidebar.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-muted-foreground">
          No sections in this course.
        </div>
      ) : null}
    </Accordion>
  );
}
