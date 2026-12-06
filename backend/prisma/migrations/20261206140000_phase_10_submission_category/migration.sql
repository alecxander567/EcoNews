-- AlterTable: the author can choose a feed category for the submitted story
ALTER TABLE `article_submissions`
    ADD COLUMN `proposed_category_slug` VARCHAR(120) NULL;
