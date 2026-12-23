ALTER TABLE `collections` ADD `share_token` text;--> statement-breakpoint
CREATE UNIQUE INDEX `collections_share_token_unique` ON `collections` (`share_token`);