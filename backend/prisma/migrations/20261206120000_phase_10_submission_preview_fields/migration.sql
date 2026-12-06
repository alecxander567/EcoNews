-- AlterTable: author-supplied preview data reviewed by an admin
ALTER TABLE `article_submissions`
    ADD COLUMN `proposed_image_url` VARCHAR(2048) NULL,
    ADD COLUMN `proposed_summary` TEXT NULL;
