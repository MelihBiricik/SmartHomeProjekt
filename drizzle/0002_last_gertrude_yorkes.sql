ALTER TABLE `products` ADD `tag_de` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `tag_en` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `includes_de` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `includes_en` text DEFAULT '[]' NOT NULL;