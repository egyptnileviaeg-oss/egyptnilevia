-- D-067: where a reel is featured (home, about, both or none). Existing reels stay on the homepage.
ALTER TABLE `reel` ADD COLUMN `featureOn` VARCHAR(8) NOT NULL DEFAULT 'home';
