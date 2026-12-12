-- The note is now a neutral "About this article" summary instead of advice,
-- so clear previously generated notes and sources to have them regenerated.
UPDATE "articles" SET "action_note" = NULL, "action_sources" = NULL;
