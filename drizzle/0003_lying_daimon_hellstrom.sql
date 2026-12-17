ALTER TABLE `order_items` ADD `product_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_address` text DEFAULT '' NOT NULL;