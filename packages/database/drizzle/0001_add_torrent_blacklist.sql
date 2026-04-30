CREATE TABLE `torrent_blacklist` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`info_hash` text NOT NULL,
	`torrent_name` text NOT NULL,
	`subscription_id` integer,
	`reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `torrent_blacklist_info_hash_unique` ON `torrent_blacklist` (`info_hash`);
