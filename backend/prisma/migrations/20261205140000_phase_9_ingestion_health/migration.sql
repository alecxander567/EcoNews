-- AlterTable: ingestion source health tracking
ALTER TABLE `article_sources`
    ADD COLUMN `last_fetched_at` DATETIME(3) NULL,
    ADD COLUMN `last_success_at` DATETIME(3) NULL,
    ADD COLUMN `last_failure_at` DATETIME(3) NULL,
    ADD COLUMN `consecutive_failures` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `last_error` TEXT NULL;

-- AlterTable: protect editorially managed articles from ingestion overwrites
ALTER TABLE `articles` ADD COLUMN `editorially_managed` BOOLEAN NOT NULL DEFAULT false;
