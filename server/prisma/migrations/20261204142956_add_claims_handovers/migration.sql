-- CreateTable
CREATE TABLE `Claim` (
    `id` VARCHAR(191) NOT NULL,
    `reportId` VARCHAR(191) NOT NULL,
    `claimantId` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `proofDescription` TEXT NOT NULL,
    `responderNote` VARCHAR(500) NULL,
    `respondedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Claim_reportId_status_idx`(`reportId`, `status`),
    INDEX `Claim_claimantId_idx`(`claimantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Message` (
    `id` VARCHAR(191) NOT NULL,
    `claimId` VARCHAR(191) NOT NULL,
    `senderId` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Message_claimId_createdAt_idx`(`claimId`, `createdAt`),
    INDEX `Message_senderId_idx`(`senderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Handover` (
    `id` VARCHAR(191) NOT NULL,
    `claimId` VARCHAR(191) NOT NULL,
    `status` ENUM('INITIATED', 'CODE_VERIFIED', 'COMPLETED', 'DISPUTED', 'CANCELLED') NOT NULL DEFAULT 'INITIATED',
    `handoverLocationId` VARCHAR(191) NULL,
    `customLocationName` VARCHAR(160) NULL,
    `scheduledAt` DATETIME(3) NULL,
    `notes` VARCHAR(500) NULL,
    `verificationCodeHash` VARCHAR(255) NOT NULL,
    `codeExpiresAt` DATETIME(3) NOT NULL,
    `verifyAttempts` INTEGER NOT NULL DEFAULT 0,
    `codeVerifiedAt` DATETIME(3) NULL,
    `codeInvalidatedAt` DATETIME(3) NULL,
    `ownerConfirmedAt` DATETIME(3) NULL,
    `claimantConfirmedAt` DATETIME(3) NULL,
    `disputedById` VARCHAR(191) NULL,
    `disputeReason` TEXT NULL,
    `resolvedById` VARCHAR(191) NULL,
    `resolutionNote` TEXT NULL,
    `resolvedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Handover_claimId_key`(`claimId`),
    INDEX `Handover_status_idx`(`status`),
    INDEX `Handover_codeExpiresAt_idx`(`codeExpiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Claim` ADD CONSTRAINT `Claim_reportId_fkey` FOREIGN KEY (`reportId`) REFERENCES `Report`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Claim` ADD CONSTRAINT `Claim_claimantId_fkey` FOREIGN KEY (`claimantId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_claimId_fkey` FOREIGN KEY (`claimId`) REFERENCES `Claim`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_senderId_fkey` FOREIGN KEY (`senderId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Handover` ADD CONSTRAINT `Handover_claimId_fkey` FOREIGN KEY (`claimId`) REFERENCES `Claim`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Handover` ADD CONSTRAINT `Handover_handoverLocationId_fkey` FOREIGN KEY (`handoverLocationId`) REFERENCES `HandoverLocation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
