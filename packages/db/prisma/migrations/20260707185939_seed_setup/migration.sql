/*
  Warnings:

  - You are about to drop the column `capstoneAttachments` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `capstoneConfig` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `heatmap` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `others` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `scores` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `subtitles` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `supplements` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `timelines` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `transcriptions` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `videoMaterial` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `videoPlaylist` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `videoSize` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `videoSource` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `videoThumbnail` on the `content` table. All the data in the column will be lost.
  - You are about to drop the column `progress` on the `section` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "content" DROP COLUMN "capstoneAttachments",
DROP COLUMN "capstoneConfig",
DROP COLUMN "heatmap",
DROP COLUMN "others",
DROP COLUMN "scores",
DROP COLUMN "subtitles",
DROP COLUMN "supplements",
DROP COLUMN "timelines",
DROP COLUMN "transcriptions",
DROP COLUMN "videoMaterial",
DROP COLUMN "videoPlaylist",
DROP COLUMN "videoSize",
DROP COLUMN "videoSource",
DROP COLUMN "videoThumbnail",
ALTER COLUMN "attempts" DROP DEFAULT;

-- AlterTable
ALTER TABLE "section" DROP COLUMN "progress";

-- CreateTable
CREATE TABLE "video_content" (
    "contentId" TEXT NOT NULL,
    "source" TEXT,
    "playlist" TEXT,
    "thumbnail" TEXT,
    "size" INTEGER,

    CONSTRAINT "video_content_pkey" PRIMARY KEY ("contentId")
);

-- CreateTable
CREATE TABLE "video_material" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "filename" TEXT,
    "size" TEXT,
    "filetype" TEXT,
    "url" TEXT NOT NULL,

    CONSTRAINT "video_material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subtitle" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "subtitle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcription" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "transcription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capstone_content" (
    "contentId" TEXT NOT NULL,
    "configUrl" TEXT,

    CONSTRAINT "capstone_content_pkey" PRIMARY KEY ("contentId")
);

-- CreateTable
CREATE TABLE "capstone_attachment" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "filename" TEXT,
    "size" TEXT,
    "filetype" TEXT,
    "url" TEXT NOT NULL,

    CONSTRAINT "capstone_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timeline" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,

    CONSTRAINT "timeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "heatmap_entry" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "time" DOUBLE PRECISION NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "heatmap_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplement" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "filename" TEXT,
    "size" TEXT,
    "filetype" TEXT,
    "url" TEXT NOT NULL,

    CONSTRAINT "supplement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "other_file" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "filename" TEXT,
    "size" TEXT,
    "filetype" TEXT,
    "url" TEXT NOT NULL,

    CONSTRAINT "other_file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_score" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_score_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_note" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_progress" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "video_material_contentId_idx" ON "video_material"("contentId");

-- CreateIndex
CREATE INDEX "subtitle_contentId_idx" ON "subtitle"("contentId");

-- CreateIndex
CREATE UNIQUE INDEX "subtitle_contentId_language_key" ON "subtitle"("contentId", "language");

-- CreateIndex
CREATE INDEX "transcription_contentId_idx" ON "transcription"("contentId");

-- CreateIndex
CREATE UNIQUE INDEX "transcription_contentId_language_key" ON "transcription"("contentId", "language");

-- CreateIndex
CREATE INDEX "capstone_attachment_contentId_idx" ON "capstone_attachment"("contentId");

-- CreateIndex
CREATE INDEX "timeline_contentId_idx" ON "timeline"("contentId");

-- CreateIndex
CREATE INDEX "heatmap_entry_contentId_idx" ON "heatmap_entry"("contentId");

-- CreateIndex
CREATE INDEX "supplement_contentId_idx" ON "supplement"("contentId");

-- CreateIndex
CREATE INDEX "other_file_contentId_idx" ON "other_file"("contentId");

-- CreateIndex
CREATE INDEX "quiz_score_contentId_idx" ON "quiz_score"("contentId");

-- CreateIndex
CREATE INDEX "quiz_score_userId_idx" ON "quiz_score"("userId");

-- CreateIndex
CREATE INDEX "content_note_contentId_idx" ON "content_note"("contentId");

-- CreateIndex
CREATE INDEX "content_note_userId_idx" ON "content_note"("userId");

-- CreateIndex
CREATE INDEX "content_progress_contentId_idx" ON "content_progress"("contentId");

-- CreateIndex
CREATE INDEX "content_progress_userId_idx" ON "content_progress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "content_progress_userId_contentId_key" ON "content_progress"("userId", "contentId");

-- AddForeignKey
ALTER TABLE "video_content" ADD CONSTRAINT "video_content_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_material" ADD CONSTRAINT "video_material_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "video_content"("contentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subtitle" ADD CONSTRAINT "subtitle_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "video_content"("contentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcription" ADD CONSTRAINT "transcription_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "video_content"("contentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capstone_content" ADD CONSTRAINT "capstone_content_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capstone_attachment" ADD CONSTRAINT "capstone_attachment_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "capstone_content"("contentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline" ADD CONSTRAINT "timeline_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "heatmap_entry" ADD CONSTRAINT "heatmap_entry_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplement" ADD CONSTRAINT "supplement_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "other_file" ADD CONSTRAINT "other_file_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_score" ADD CONSTRAINT "quiz_score_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_score" ADD CONSTRAINT "quiz_score_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_note" ADD CONSTRAINT "content_note_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_note" ADD CONSTRAINT "content_note_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_progress" ADD CONSTRAINT "content_progress_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_progress" ADD CONSTRAINT "content_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
