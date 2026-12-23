CREATE TABLE `collections` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `item_collections` (
	`item_id` text NOT NULL,
	`collection_id` text NOT NULL,
	PRIMARY KEY(`item_id`, `collection_id`),
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `item_collections_collection_idx` ON `item_collections` (`collection_id`);--> statement-breakpoint
ALTER TABLE `items` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `items` ADD `status` text;--> statement-breakpoint
CREATE INDEX `items_url_idx` ON `items` (`url`);