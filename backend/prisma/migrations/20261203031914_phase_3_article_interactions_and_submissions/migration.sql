-- CreateTable
CREATE TABLE `article_votes` (
    `id` VARCHAR(36) NOT NULL,
    `article_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `vote` ENUM('UPVOTE', 'DOWNVOTE') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `article_votes_article_id_idx`(`article_id`),
    INDEX `article_votes_user_id_idx`(`user_id`),
    UNIQUE INDEX `article_votes_article_id_user_id_key`(`article_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_comments` (
    `id` VARCHAR(36) NOT NULL,
    `article_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NULL,
    `parent_comment_id` VARCHAR(36) NULL,
    `content` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `article_comments_article_id_created_at_idx`(`article_id`, `created_at`),
    INDEX `article_comments_parent_comment_id_idx`(`parent_comment_id`),
    INDEX `article_comments_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_bookmarks` (
    `user_id` VARCHAR(36) NOT NULL,
    `article_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `article_bookmarks_article_id_idx`(`article_id`),
    PRIMARY KEY (`user_id`, `article_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_submissions` (
    `id` VARCHAR(36) NOT NULL,
    `submitted_by` VARCHAR(36) NOT NULL,
    `source_url` VARCHAR(2048) NOT NULL,
    `source_url_hash` VARCHAR(64) NOT NULL,
    `proposed_title` VARCHAR(500) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `reviewed_by` VARCHAR(36) NULL,
    `review_reason` TEXT NULL,
    `article_id` VARCHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewed_at` DATETIME(3) NULL,

    UNIQUE INDEX `article_submissions_article_id_key`(`article_id`),
    INDEX `article_submissions_submitted_by_status_created_at_idx`(`submitted_by`, `status`, `created_at`),
    INDEX `article_submissions_status_created_at_idx`(`status`, `created_at`),
    INDEX `article_submissions_reviewed_by_idx`(`reviewed_by`),
    UNIQUE INDEX `article_submissions_submitted_by_source_url_hash_status_key`(`submitted_by`, `source_url_hash`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `article_votes` ADD CONSTRAINT `article_votes_article_id_fkey` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_votes` ADD CONSTRAINT `article_votes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_comments` ADD CONSTRAINT `article_comments_article_id_fkey` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_comments` ADD CONSTRAINT `article_comments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_comments` ADD CONSTRAINT `article_comments_parent_comment_id_fkey` FOREIGN KEY (`parent_comment_id`) REFERENCES `article_comments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_bookmarks` ADD CONSTRAINT `article_bookmarks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_bookmarks` ADD CONSTRAINT `article_bookmarks_article_id_fkey` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_submissions` ADD CONSTRAINT `article_submissions_submitted_by_fkey` FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_submissions` ADD CONSTRAINT `article_submissions_reviewed_by_fkey` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_submissions` ADD CONSTRAINT `article_submissions_article_id_fkey` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
