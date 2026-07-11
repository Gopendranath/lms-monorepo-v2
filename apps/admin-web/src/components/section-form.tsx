"use client";

import { useEffect, useState } from "react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Textarea } from "@lms/ui/components/textarea";
import { Switch } from "@lms/ui/components/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lms/ui/components/dialog";
import type {
  CreateSectionInput,
  Section,
  UpdateSectionInput,
} from "@/hooks/use-courses";

interface SectionFormProps {
  section?: Section | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateSectionInput) => void;
  onUpdate?: (data: UpdateSectionInput) => void;
  isPending: boolean;
}

export function SectionForm({
  section,
  open,
  onOpenChange,
  onSubmit,
  onUpdate,
  isPending,
}: SectionFormProps) {
  const isEditing = Boolean(section);
  const [title, setTitle] = useState(section?.title ?? "");
  const [description, setDescription] = useState(section?.description ?? "");
  const [isPublic, setIsPublic] = useState(section?.isPublic ?? false);

  useEffect(() => {
    setTitle(section?.title ?? "");
    setDescription(section?.description ?? "");
    setIsPublic(section?.isPublic ?? false);
  }, [
    section?.id,
    section?.title,
    section?.description,
    section?.isPublic,
    open,
  ]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isEditing) {
      const data: UpdateSectionInput = {
        title: title.trim(),
        isPublic,
        description: description.trim() ? description.trim() : null,
      };
      onUpdate?.(data);
      return;
    }
    const data: CreateSectionInput = {
      title: title.trim(),
      isPublic,
    };
    if (description.trim()) data.description = description.trim();
    onSubmit(data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Section" : "Add Section"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the section details below."
              : "Create a new section. You can add content items after creating it."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="section-title">Title</Label>
            <Input
              id="section-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Getting Started"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="section-description">Description</Label>
            <Textarea
              id="section-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this section covers."
              rows={3}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="section-public">Public preview</Label>
              <p className="text-xs text-muted-foreground">
                Allow non-enrolled users to view this section.
              </p>
            </div>
            <Switch
              id="section-public"
              checked={isPublic}
              onCheckedChange={setIsPublic}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Section"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
