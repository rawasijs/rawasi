-- A page may be under another address (`/services/<slug>`): its slug stays its own in its language.
ALTER TABLE "cms_pages" ADD COLUMN "folder" TEXT;
