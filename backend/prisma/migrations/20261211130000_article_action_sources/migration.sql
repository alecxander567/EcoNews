-- Store the searched source links shown with the AI note.
ALTER TABLE "articles" ADD COLUMN "action_sources" JSON;

-- One-time reset so previously generated generic notes are recreated with the
-- source-grounded prompt.
UPDATE "articles" SET "action_note" = NULL;
