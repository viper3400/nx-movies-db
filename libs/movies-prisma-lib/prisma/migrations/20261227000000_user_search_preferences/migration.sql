CREATE TABLE `movies_user_search_preferences` (
    `userName` VARCHAR(255) NOT NULL,
    `filters` TEXT NOT NULL,

    PRIMARY KEY (`userName`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
