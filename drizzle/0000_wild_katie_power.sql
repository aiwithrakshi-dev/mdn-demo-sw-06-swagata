-- Design and developed by "https://www.mydesignnexus.in/"
-- Watermark: "mydesignnexus"
CREATE TABLE `appointment_events` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`appointment_id` varchar(36) NOT NULL,
	`type` enum('created','rescheduled','status_changed','note_added','reminder_sent') NOT NULL,
	`from_value` text,
	`to_value` text,
	`actor_type` enum('ai','user','system') NOT NULL,
	`actor_user_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `appointment_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`customer_id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`starts_at` datetime NOT NULL,
	`ends_at` datetime NOT NULL,
	`status` enum('booked','confirmed','checked_in','completed','cancelled','no_show') NOT NULL DEFAULT 'booked',
	`source` enum('ai_chat','ai_call','staff','online') NOT NULL DEFAULT 'staff',
	`after_hours` boolean NOT NULL DEFAULT false,
	`booked_by_user_id` varchar(36),
	`conversation_id` varchar(36),
	`call_id` varchar(36),
	`price_inr_snapshot` int NOT NULL DEFAULT 0,
	`notes` text,
	`cancel_reason` varchar(300),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`actor_user_id` varchar(36),
	`actor_type` enum('user','ai','system') NOT NULL,
	`action` varchar(120) NOT NULL,
	`target_type` varchar(64),
	`target_id` varchar(36),
	`metadata` json,
	`ip` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `business_hours` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`weekday` int NOT NULL,
	`is_closed` boolean NOT NULL DEFAULT false,
	`opens_at` varchar(5),
	`closes_at` varchar(5),
	`break_starts_at` varchar(5),
	`break_ends_at` varchar(5),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `business_hours_id` PRIMARY KEY(`id`),
	CONSTRAINT `bh_org_weekday_uq` UNIQUE(`org_id`,`weekday`)
);
--> statement-breakpoint
CREATE TABLE `call_turns` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`call_id` varchar(36) NOT NULL,
	`speaker` enum('caller','ai','staff') NOT NULL,
	`text` text NOT NULL,
	`offset_seconds` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `call_turns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `calls` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`customer_id` varchar(36),
	`from_number` varchar(24) NOT NULL,
	`started_at` datetime NOT NULL,
	`duration_seconds` int NOT NULL DEFAULT 0,
	`answered_by` enum('ai','human','missed') NOT NULL DEFAULT 'ai',
	`after_hours` boolean NOT NULL DEFAULT false,
	`language` enum('en','kn','hi') NOT NULL DEFAULT 'en',
	`outcome` enum('booked','rescheduled','cancelled','answered','handed_off','missed') NOT NULL,
	`summary` text,
	`appointment_id` varchar(36),
	`scenario` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `conversations` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`customer_id` varchar(36),
	`channel` enum('web_chat','whatsapp','instagram') NOT NULL,
	`status` enum('open','needs_human','resolved') NOT NULL DEFAULT 'open',
	`priority` enum('normal','high') NOT NULL DEFAULT 'normal',
	`handled_by` enum('ai','human','mixed') NOT NULL DEFAULT 'ai',
	`ai_paused` boolean NOT NULL DEFAULT false,
	`assigned_user_id` varchar(36),
	`language` enum('en','kn','hi') NOT NULL DEFAULT 'en',
	`visitor_token_hash` varchar(64),
	`last_message_at` timestamp NOT NULL DEFAULT (now()),
	`last_message_preview` varchar(240),
	`unread_count` int NOT NULL DEFAULT 0,
	`ai_state` json,
	`outcome` enum('booked','rescheduled','cancelled','answered','handed_off','abandoned'),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`full_name` varchar(160) NOT NULL,
	`phone` varchar(24) NOT NULL,
	`email` varchar(160),
	`preferred_language` enum('en','kn','hi') NOT NULL DEFAULT 'en',
	`notes` text,
	`tags` json NOT NULL,
	`reminder_consent` boolean NOT NULL DEFAULT true,
	`source` enum('walk_in','chat','call','manual') NOT NULL DEFAULT 'manual',
	`first_seen_at` timestamp NOT NULL DEFAULT (now()),
	`last_visit_at` timestamp,
	`visit_count` int NOT NULL DEFAULT 0,
	`no_show_count` int NOT NULL DEFAULT 0,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customers_id` PRIMARY KEY(`id`),
	CONSTRAINT `customers_org_phone_uq` UNIQUE(`org_id`,`phone`)
);
--> statement-breakpoint
CREATE TABLE `faqs` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`question` varchar(240) NOT NULL,
	`answer_en` text NOT NULL,
	`answer_kn` text NOT NULL,
	`answer_hi` text NOT NULL,
	`keywords` json NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `faqs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `holidays` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`date` varchar(10) NOT NULL,
	`label` varchar(160) NOT NULL,
	`is_closed` boolean NOT NULL DEFAULT true,
	`opens_at` varchar(5),
	`closes_at` varchar(5),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `holidays_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`role` enum('owner','manager','front_desk','practitioner') NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`invited_by` varchar(36),
	`expires_at` timestamp NOT NULL,
	`accepted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `invitations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` varchar(36) NOT NULL,
	`job_name` varchar(80) NOT NULL,
	`started_at` timestamp NOT NULL,
	`finished_at` timestamp,
	`status` enum('ok','error') NOT NULL,
	`items_processed` int NOT NULL DEFAULT 0,
	`error_message` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `job_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`role` enum('owner','manager','front_desk','practitioner') NOT NULL,
	`staff_id` varchar(36),
	`status` enum('active','invited','disabled') NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `memberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `memberships_org_user_uq` UNIQUE(`org_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`conversation_id` varchar(36) NOT NULL,
	`direction` enum('inbound','outbound','internal') NOT NULL,
	`author_type` enum('customer','ai','user','system','note') NOT NULL,
	`author_user_id` varchar(36),
	`body` text NOT NULL,
	`language` enum('en','kn','hi') NOT NULL DEFAULT 'en',
	`meta` json,
	`delivery_status` enum('sent','delivered','read') NOT NULL DEFAULT 'sent',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`type` enum('needs_human','ai_booking','cancellation','no_show','invitation_accepted') NOT NULL,
	`title` varchar(200) NOT NULL,
	`body` text NOT NULL,
	`link` varchar(255),
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`type` enum('clinic','salon','gym') NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
	`phone` varchar(32),
	`email` varchar(160),
	`address` text,
	`city` varchar(80),
	`state` varchar(80),
	`postal_code` varchar(20),
	`maps_url` varchar(500),
	`is_demo` boolean NOT NULL DEFAULT false,
	`notification_settings` json,
	`onboarding_completed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `outbox_messages` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36),
	`channel` enum('whatsapp','sms','email','web_chat') NOT NULL,
	`to` varchar(255) NOT NULL,
	`subject` varchar(255),
	`body` text NOT NULL,
	`related_type` varchar(64),
	`related_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `outbox_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `receptionist_settings` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`display_name` varchar(160) NOT NULL,
	`greeting_en` text NOT NULL,
	`greeting_kn` text NOT NULL,
	`greeting_hi` text NOT NULL,
	`tone` enum('warm','formal','brief') NOT NULL DEFAULT 'warm',
	`languages_enabled` json NOT NULL,
	`can_book` boolean NOT NULL DEFAULT true,
	`can_reschedule` boolean NOT NULL DEFAULT true,
	`can_cancel` boolean NOT NULL DEFAULT true,
	`min_lead_minutes` int NOT NULL DEFAULT 60,
	`max_days_ahead` int NOT NULL DEFAULT 30,
	`handoff_keywords` json NOT NULL,
	`after_hours_message` text NOT NULL,
	`emergency_message` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `receptionist_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `receptionist_settings_org_id_unique` UNIQUE(`org_id`)
);
--> statement-breakpoint
CREATE TABLE `reminder_rules` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`trigger` enum('before_appointment','after_completed','after_no_show') NOT NULL,
	`offset_minutes` int NOT NULL,
	`channel` enum('whatsapp','sms','email') NOT NULL,
	`template_en` text NOT NULL,
	`template_kn` text NOT NULL,
	`template_hi` text NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reminder_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`rule_id` varchar(36),
	`appointment_id` varchar(36) NOT NULL,
	`customer_id` varchar(36) NOT NULL,
	`channel` enum('whatsapp','sms','email') NOT NULL,
	`scheduled_for` datetime NOT NULL,
	`sent_at` datetime,
	`status` enum('scheduled','sent','skipped','cancelled') NOT NULL DEFAULT 'scheduled',
	`skip_reason` varchar(120),
	`rendered_body` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reminders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`description` text,
	`aliases` json NOT NULL,
	`duration_minutes` int NOT NULL,
	`buffer_minutes` int NOT NULL DEFAULT 0,
	`price_inr` int NOT NULL DEFAULT 0,
	`is_bookable_online` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`active_org_id` varchar(36),
	`user_agent` varchar(500),
	`ip` varchar(64),
	`expires_at` timestamp NOT NULL,
	`revoked_at` timestamp,
	`last_seen_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `staff` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`full_name` varchar(160) NOT NULL,
	`title` varchar(120) NOT NULL,
	`languages` json NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `staff_hours` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`weekday` int NOT NULL,
	`starts_at` varchar(5) NOT NULL,
	`ends_at` varchar(5) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_hours_id` PRIMARY KEY(`id`),
	CONSTRAINT `sh_staff_weekday_uq` UNIQUE(`staff_id`,`weekday`)
);
--> statement-breakpoint
CREATE TABLE `staff_services` (
	`org_id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_services_staff_id_service_id_pk` PRIMARY KEY(`staff_id`,`service_id`)
);
--> statement-breakpoint
CREATE TABLE `staff_time_off` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`starts_at` datetime NOT NULL,
	`ends_at` datetime NOT NULL,
	`reason` varchar(240),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_time_off_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`full_name` varchar(160) NOT NULL,
	`is_platform_admin` boolean NOT NULL DEFAULT false,
	`theme_preference` enum('light','dark','system') NOT NULL DEFAULT 'light',
	`failed_login_count` int NOT NULL DEFAULT 0,
	`locked_until` timestamp,
	`last_login_at` timestamp,
	`email_verified_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `appointment_events` ADD CONSTRAINT `appointment_events_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointment_events` ADD CONSTRAINT `appointment_events_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointment_events` ADD CONSTRAINT `appointment_events_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_booked_by_user_id_users_id_fk` FOREIGN KEY (`booked_by_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `business_hours` ADD CONSTRAINT `business_hours_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `call_turns` ADD CONSTRAINT `call_turns_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `call_turns` ADD CONSTRAINT `call_turns_call_id_calls_id_fk` FOREIGN KEY (`call_id`) REFERENCES `calls`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `calls` ADD CONSTRAINT `calls_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `calls` ADD CONSTRAINT `calls_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `calls` ADD CONSTRAINT `calls_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_assigned_user_id_users_id_fk` FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customers` ADD CONSTRAINT `customers_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `faqs` ADD CONSTRAINT `faqs_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_invited_by_users_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `memberships` ADD CONSTRAINT `memberships_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `memberships` ADD CONSTRAINT `memberships_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `messages` ADD CONSTRAINT `messages_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `messages` ADD CONSTRAINT `messages_conversation_id_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `messages` ADD CONSTRAINT `messages_author_user_id_users_id_fk` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `outbox_messages` ADD CONSTRAINT `outbox_messages_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `receptionist_settings` ADD CONSTRAINT `receptionist_settings_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminder_rules` ADD CONSTRAINT `reminder_rules_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_rule_id_reminder_rules_id_fk` FOREIGN KEY (`rule_id`) REFERENCES `reminder_rules`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_appointment_id_appointments_id_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_active_org_id_organizations_id_fk` FOREIGN KEY (`active_org_id`) REFERENCES `organizations`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff` ADD CONSTRAINT `staff_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_hours` ADD CONSTRAINT `staff_hours_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_hours` ADD CONSTRAINT `staff_hours_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_services` ADD CONSTRAINT `staff_services_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_services` ADD CONSTRAINT `staff_services_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_services` ADD CONSTRAINT `staff_services_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_time_off` ADD CONSTRAINT `staff_time_off_org_id_organizations_id_fk` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_time_off` ADD CONSTRAINT `staff_time_off_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `appt_events_appt_idx` ON `appointment_events` (`appointment_id`);--> statement-breakpoint
CREATE INDEX `appts_org_starts_idx` ON `appointments` (`org_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `appts_org_staff_starts_idx` ON `appointments` (`org_id`,`staff_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `appts_org_customer_idx` ON `appointments` (`org_id`,`customer_id`);--> statement-breakpoint
CREATE INDEX `audit_org_created_idx` ON `audit_logs` (`org_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `call_turns_call_idx` ON `call_turns` (`call_id`,`offset_seconds`);--> statement-breakpoint
CREATE INDEX `calls_org_started_idx` ON `calls` (`org_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `conv_org_last_msg_idx` ON `conversations` (`org_id`,`last_message_at`);--> statement-breakpoint
CREATE INDEX `conv_org_status_idx` ON `conversations` (`org_id`,`status`);--> statement-breakpoint
CREATE INDEX `customers_org_name_idx` ON `customers` (`org_id`,`full_name`);--> statement-breakpoint
CREATE INDEX `faqs_org_idx` ON `faqs` (`org_id`);--> statement-breakpoint
CREATE INDEX `holidays_org_date_idx` ON `holidays` (`org_id`,`date`);--> statement-breakpoint
CREATE INDEX `invitations_org_idx` ON `invitations` (`org_id`);--> statement-breakpoint
CREATE INDEX `invitations_token_idx` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `job_runs_name_started_idx` ON `job_runs` (`job_name`,`started_at`);--> statement-breakpoint
CREATE INDEX `memberships_user_idx` ON `memberships` (`user_id`);--> statement-breakpoint
CREATE INDEX `messages_conv_created_idx` ON `messages` (`conversation_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notif_user_read_idx` ON `notifications` (`user_id`,`read_at`);--> statement-breakpoint
CREATE INDEX `outbox_org_created_idx` ON `outbox_messages` (`org_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `prt_token_hash_idx` ON `password_reset_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `rem_rules_org_idx` ON `reminder_rules` (`org_id`);--> statement-breakpoint
CREATE INDEX `reminders_status_sched_idx` ON `reminders` (`status`,`scheduled_for`);--> statement-breakpoint
CREATE INDEX `reminders_org_idx` ON `reminders` (`org_id`);--> statement-breakpoint
CREATE INDEX `services_org_idx` ON `services` (`org_id`);--> statement-breakpoint
CREATE INDEX `sessions_token_hash_idx` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `staff_org_idx` ON `staff` (`org_id`);--> statement-breakpoint
CREATE INDEX `ss_org_idx` ON `staff_services` (`org_id`);--> statement-breakpoint
CREATE INDEX `sto_org_staff_idx` ON `staff_time_off` (`org_id`,`staff_id`);