-- CreateTable
CREATE TABLE `Report` (
    `id` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NOT NULL,
    `type` ENUM('LOST', 'FOUND') NOT NULL,
    `status` ENUM('ACTIVE', 'CLAIMED', 'RECOVERED', 'CLOSED', 'REMOVED') NOT NULL DEFAULT 'ACTIVE',
    `itemName` VARCHAR(120) NOT NULL,
    `description` TEXT NOT NULL,
    `incidentDate` DATETIME(3) NOT NULL,
    `locationName` VARCHAR(160) NOT NULL,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `hideExactLocation` BOOLEAN NOT NULL DEFAULT false,
    `photoUrl` VARCHAR(500) NULL,
    `photoStorageKey` VARCHAR(255) NULL,
    `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Report_type_status_isDeleted_idx`(`type`, `status`, `isDeleted`),
    INDEX `Report_categoryId_idx`(`categoryId`),
    INDEX `Report_authorId_idx`(`authorId`),
    INDEX `Report_incidentDate_idx`(`incidentDate`),
    INDEX `Report_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
