CREATE TABLE `movies_provider_genre_mappings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(50) NOT NULL,
    `scope` VARCHAR(100) NOT NULL,
    `providerKey` VARCHAR(255) NOT NULL,
    `label` VARCHAR(255) NOT NULL,
    `genreId` INTEGER UNSIGNED NOT NULL,

    UNIQUE INDEX `movies_provider_genre_identity_genre` (`provider`, `scope`, `providerKey`, `genreId`),
    INDEX `movies_provider_genre_genreId_idx` (`genreId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `movies_provider_genre_mappings_genreId_fkey`
      FOREIGN KEY (`genreId`) REFERENCES `videodb_genres`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
