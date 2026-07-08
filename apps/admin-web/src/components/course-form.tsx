"use client";

import { useState } from "react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Textarea } from "@lms/ui/components/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lms/ui/components/dialog";
import type { Course, CreateCourseInput } from "@/hooks/use-courses";

interface CourseFormProps {
  course?: Course | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateCourseInput) => void;
  isPending: boolean;
}

export function CourseForm({
  course,
  open,
  onOpenChange,
  onSubmit,
  isPending,
}: CourseFormProps) {
  const isEditing = Boolean(course);
  const [title, setTitle] = useState(course?.title ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [coverImage, setCoverImage] = useState(course?.coverImage ?? "");
  const [thumbnail, setThumbnail] = useState(course?.thumbnail ?? "");
  const [price, setPrice] = useState<string>(
    course?.price != null ? String(course.price) : "0",
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data: CreateCourseInput = {
      title: title.trim(),
      description: description.trim(),
      price: Number(price) || 0,
    };
    if (coverImage.trim()) data.coverImage = coverImage.trim();
    if (thumbnail.trim()) data.thumbnail = thumbnail.trim();
    onSubmit(data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Course" : "Add Course"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the course details below."
              : "Create a new course. You can add sections and content after creating it."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="course-title">Title</Label>
            <Input
              id="course-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Introduction to Web Development"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="course-description">Description</Label>
            <Textarea
              id="course-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short description of what learners will get from this course."
              rows={4}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="course-cover">Cover Image URL</Label>
              <Input
                id="course-cover"
                type="url"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="course-thumbnail">Thumbnail URL</Label>
              <Input
                id="course-thumbnail"
                type="url"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="course-price">Price (USD)</Label>
            <Input
              id="course-price"
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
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
                  : "Create Course"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
