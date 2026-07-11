-- Add markdownUrl column on content for the R2-stored markdown description
-- shown to learners when they click a non-Video content item in the section list.
-- Nullable so existing rows remain valid and Video rows never need it.

ALTER TABLE "content" ADD COLUMN "markdownUrl" TEXT;
