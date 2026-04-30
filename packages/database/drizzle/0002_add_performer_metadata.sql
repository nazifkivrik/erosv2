-- Alter performers table to add new metadata columns
ALTER TABLE `performers` ADD COLUMN `ethnicity` text;
ALTER TABLE `performers` ADD COLUMN `gender` text;
ALTER TABLE `performers` ADD COLUMN `height` integer;
ALTER TABLE `performers` ADD COLUMN `weight` integer;
ALTER TABLE `performers` ADD COLUMN `measurements` text;
ALTER TABLE `performers` ADD COLUMN `hair_color` text;
ALTER TABLE `performers` ADD COLUMN `eye_color` text;
