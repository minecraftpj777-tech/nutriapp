CREATE TABLE `lab_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`patient_id` integer NOT NULL,
	`date` text NOT NULL,
	`marker` text NOT NULL,
	`value` real NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lab_results_patient_idx` ON `lab_results` (`patient_id`,`marker`,`date`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nutritionist_id` integer NOT NULL,
	`patient_id` integer NOT NULL,
	`date` text NOT NULL,
	`concept` text NOT NULL,
	`base_cents` integer NOT NULL,
	`vat_pct` real DEFAULT 0 NOT NULL,
	`total_cents` integer NOT NULL,
	`method` text NOT NULL,
	`sessions` integer DEFAULT 1 NOT NULL,
	`invoice_number` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`nutritionist_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `payments_nutritionist_idx` ON `payments` (`nutritionist_id`,`date`);--> statement-breakpoint
ALTER TABLE `appointments` ADD `video_url` text;--> statement-breakpoint
ALTER TABLE `users` ADD `business_name` text;--> statement-breakpoint
ALTER TABLE `users` ADD `tax_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD `address` text;--> statement-breakpoint
ALTER TABLE `users` ADD `vat_pct` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `invoice_note` text;