-- CreateTable
CREATE TABLE `homewebbridge_inventory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `starttime` DATETIME(0) NULL,
    `endtime` DATETIME(0) NULL,
    `state` INTEGER NULL,
    `name` TEXT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `homewebbridge_inventorydata` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `movieid` INTEGER NOT NULL,
    `state` INTEGER NULL,
    `inventoryid` INTEGER NOT NULL,
    `rackid` VARCHAR(12) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `homewebbridge_usermoviesettings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `vdb_movieid` INTEGER NOT NULL,
    `asp_username` VARCHAR(45) NOT NULL,
    `is_favorite` BOOLEAN NULL,
    `watchagain` BOOLEAN NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `homewebbridge_userseen` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `vdb_videoid` INTEGER NOT NULL,
    `viewdate` DATETIME(0) NOT NULL,
    `asp_viewgroup` VARCHAR(45) NOT NULL,
    `asp_username` VARCHAR(45) NOT NULL,

    UNIQUE INDEX `id_UNIQUE`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_actors` (
    `name` VARCHAR(255) NOT NULL,
    `actorid` VARCHAR(15) NOT NULL DEFAULT '',
    `imgurl` VARCHAR(255) NOT NULL DEFAULT '',
    `checked` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `actorid`(`actorid`),
    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_genres` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_mediatypes` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(15) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL DEFAULT '',
    `passwd` VARCHAR(100) NOT NULL DEFAULT '',
    `cookiecode` VARCHAR(100) NULL,
    `permissions` INTEGER UNSIGNED NULL,
    `timestamp` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `email` VARCHAR(255) NULL,

    UNIQUE INDEX `name`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_videodata` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `md5` VARCHAR(32) NULL,
    `title` VARCHAR(255) NULL,
    `subtitle` VARCHAR(255) NULL,
    `language` VARCHAR(255) NULL,
    `diskid` VARCHAR(15) NULL,
    `comment` VARCHAR(255) NULL,
    `disklabel` VARCHAR(32) NULL,
    `imdbID` VARCHAR(30) NULL,
    `year` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `imgurl` VARCHAR(255) NULL,
    `director` VARCHAR(255) NULL,
    `actors` TEXT NULL,
    `runtime` INTEGER UNSIGNED NULL,
    `country` VARCHAR(255) NULL,
    `plot` TEXT NULL,
    `rating` VARCHAR(15) NULL,
    `filename` VARCHAR(255) NULL,
    `filesize` BIGINT UNSIGNED NULL,
    `filedate` DATETIME(0) NULL,
    `audio_codec` VARCHAR(255) NULL,
    `video_codec` VARCHAR(255) NULL,
    `video_width` INTEGER UNSIGNED NULL,
    `video_height` INTEGER UNSIGNED NULL,
    `istv` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `lastupdate` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `mediatype` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `custom1` VARCHAR(255) NULL,
    `custom2` VARCHAR(255) NULL,
    `custom3` VARCHAR(255) NULL,
    `custom4` VARCHAR(255) NULL,
    `created` DATETIME(0) NULL,
    `owner_id` INTEGER NOT NULL DEFAULT 1,

    INDEX `comment`(`comment`),
    INDEX `diskid_idx`(`diskid`),
    INDEX `mediatype`(`mediatype`, `istv`),
    INDEX `title_idx`(`title`),
    INDEX `vdb1_idx`(`owner_id`, `title`(50), `subtitle`(50)),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `videodb_videogenre` (
    `video_id` INTEGER UNSIGNED NOT NULL,
    `genre_id` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`video_id`, `genre_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
