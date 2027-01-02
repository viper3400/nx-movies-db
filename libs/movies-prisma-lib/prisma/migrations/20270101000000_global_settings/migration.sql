CREATE TABLE `movies_global_settings` (
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `movies_global_settings` (`key`, `value`) VALUES ('plexIndexRefreshMinutes', '5');
