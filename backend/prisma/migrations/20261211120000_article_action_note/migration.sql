-- Persist the AI-generated "What can you do?" note per article so the same
-- story always returns the same guidance instead of regenerating each time.
ALTER TABLE "articles" ADD COLUMN "action_note" TEXT;
