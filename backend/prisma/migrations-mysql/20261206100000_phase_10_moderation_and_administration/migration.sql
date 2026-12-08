-- CreateTable: polymorphic content reports reviewed by platform moderators
CREATE TABLE `content_reports` (
    `id` VARCHAR(36) NOT NULL,
    `reporter_id` VARCHAR(36) NULL,
    `target_type` VARCHAR(40) NOT NULL,
    `target_id` VARCHAR(36) NOT NULL,
    `reason` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('PENDING', 'RESOLVED', 'DISMISSED') NOT NULL DEFAULT 'PENDING',
    `reviewed_by` VARCHAR(36) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `content_reports_status_created_at_idx`(`status`, `created_at`),
    INDEX `content_reports_target_type_target_id_idx`(`target_type`, `target_id`),
    INDEX `content_reports_reporter_id_idx`(`reporter_id`),
    INDEX `content_reports_reviewed_by_idx`(`reviewed_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: append-only audit trail for platform administration
CREATE TABLE `admin_logs` (
    `id` VARCHAR(36) NOT NULL,
    `admin_id` VARCHAR(36) NULL,
    `action` VARCHAR(120) NOT NULL,
    `target_type` VARCHAR(60) NULL,
    `target_id` VARCHAR(36) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `admin_logs_created_at_idx`(`created_at`),
    INDEX `admin_logs_admin_id_idx`(`admin_id`),
    INDEX `admin_logs_action_idx`(`action`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `content_reports` ADD CONSTRAINT `content_reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `content_reports` ADD CONSTRAINT `content_reports_reviewed_by_fkey` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `admin_logs` ADD CONSTRAINT `admin_logs_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
