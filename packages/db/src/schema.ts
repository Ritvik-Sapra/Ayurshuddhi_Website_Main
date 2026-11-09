import { pgTable, index, foreignKey, check, uuid, timestamp, text, jsonb, boolean, unique, bigint, pgPolicy, integer, smallint, time, date, primaryKey, pgEnum, uniqueIndex } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const bookingStatus = pgEnum("booking_status", ['pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show'])
export const consultationType = pgEnum("consultation_type", ['in_person', 'online_video'])
export const notificationStatus = pgEnum("notification_status", ['queued', 'sent', 'failed'])
export const paymentStatus = pgEnum("payment_status", ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'])
export const postStatus = pgEnum("post_status", ['draft', 'published', 'archived'])
export const userRole = pgEnum("user_role", ['patient', 'practitioner', 'admin'])

export const availabilityExceptions = pgTable("availability_exceptions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	practitionerId: uuid("practitioner_id").notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }).notNull(),
	reason: text(),
}, (table) => [
	index("idx_availability_exceptions_lookup").using("btree", table.practitionerId.asc().nullsLast().op("uuid_ops"), table.startsAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
		columns: [table.practitionerId],
		foreignColumns: [practitioners.id],
		name: "availability_exceptions_practitioner_id_fkey"
	}).onDelete("cascade"),
	check("availability_exceptions_check", sql`ends_at > starts_at`),
]);

export const paymentEvents = pgTable("payment_events", {
	eventId: text("event_id").primaryKey().notNull(),
	payload: jsonb().notNull(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const contactMessages = pgTable("contact_messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	email: text().notNull(),
	phone: text(),
	subject: text(),
	message: text().notNull(),
	handled: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_contact_messages_unhandled").using("btree", table.createdAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`(NOT handled)`),
	check("contact_messages_name_check", sql`char_length(name) <= 80`),
	check("contact_messages_email_check", sql`char_length(email) <= 254`),
	check("contact_messages_phone_check", sql`char_length(phone) <= 20`),
	check("contact_messages_subject_check", sql`char_length(subject) <= 120`),
	check("contact_messages_message_check", sql`char_length(message) <= 1000`),
]);

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	subscribedAt: timestamp("subscribed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("newsletter_subscribers_email_key").on(table.email),
]);

export const notificationLog = pgTable("notification_log", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id"),
	bookingId: uuid("booking_id"),
	channel: text().notNull(),
	template: text().notNull(),
	status: notificationStatus().default('queued').notNull(),
	providerId: text("provider_id"),
	error: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_notification_log_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.bookingId],
		foreignColumns: [bookings.id],
		name: "notification_log_booking_id_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [profiles.id],
		name: "notification_log_user_id_fkey"
	}).onDelete("set null"),
	unique("notification_log_booking_id_channel_template_key").on(table.bookingId, table.channel, table.template),
]);

export const auditLogs = pgTable("audit_logs", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "audit_logs_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: 9223372036854775807, cache: 1 }),
	actorId: uuid("actor_id"),
	action: text().notNull(),
	entity: text().notNull(),
	entityId: text("entity_id"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_audit_logs_actor").using("btree", table.actorId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_audit_logs_entity").using("btree", table.entity.asc().nullsLast().op("text_ops"), table.entityId.asc().nullsLast().op("text_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
]);

export const services = pgTable("services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	name: text().notNull(),
	category: text(),
	description: text(),
	imageUrl: text("image_url"),
	durationMinutes: integer("duration_minutes").notNull(),
	pricePaise: integer("price_paise").notNull(),
	consultationTypes: consultationType("consultation_types").array().default(["in_person", "online_video"]).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("services_slug_key").on(table.slug),
	pgPolicy("services_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`active` }),
	check("services_duration_minutes_check", sql`duration_minutes > 0`),
	check("services_price_paise_check", sql`price_paise >= 0`),
]);

export const practitioners = pgTable("practitioners", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	profileId: uuid("profile_id"),
	name: text().notNull(),
	specialization: text(),
	bio: text(),
	photoUrl: text("photo_url"),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
		columns: [table.profileId],
		foreignColumns: [profiles.id],
		name: "practitioners_profile_id_fkey"
	}).onDelete("set null"),
	unique("practitioners_profile_id_key").on(table.profileId),
	pgPolicy("practitioners_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`active` }),
]);

export const availabilityRules = pgTable("availability_rules", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	practitionerId: uuid("practitioner_id").notNull(),
	weekday: smallint().notNull(),
	startTime: time("start_time").notNull(),
	endTime: time("end_time").notNull(),
}, (table) => [
	index("idx_availability_rules_lookup").using("btree", table.practitionerId.asc().nullsLast().op("uuid_ops"), table.weekday.asc().nullsLast().op("int2_ops")),
	foreignKey({
		columns: [table.practitionerId],
		foreignColumns: [practitioners.id],
		name: "availability_rules_practitioner_id_fkey"
	}).onDelete("cascade"),
	pgPolicy("availability_rules_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`true` }),
	check("availability_rules_check", sql`end_time > start_time`),
	check("availability_rules_weekday_check", sql`(weekday >= 0) AND (weekday <= 6)`),
]);

export const surveys = pgTable("surveys", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	kind: text().default('intake').notNull(),
	version: integer().default(1).notNull(),
	questions: jsonb().notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("surveys_slug_version_key").on(table.slug, table.version),
	pgPolicy("surveys_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`active` }),
]);

export const posts = pgTable("posts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	title: text().notNull(),
	excerpt: text(),
	content: jsonb().notNull(),
	coverImageUrl: text("cover_image_url"),
	authorId: uuid("author_id"),
	status: postStatus().default('draft').notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_posts_published").using("btree", table.publishedAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`(status = 'published'::post_status)`),
	foreignKey({
		columns: [table.authorId],
		foreignColumns: [profiles.id],
		name: "posts_author_id_fkey"
	}).onDelete("set null"),
	unique("posts_slug_key").on(table.slug),
	pgPolicy("posts_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`((status = 'published'::post_status) AND (published_at <= now()))` }),
]);

export const profiles = pgTable("profiles", {
	id: uuid().primaryKey().notNull(),
	email: text(),
	fullName: text("full_name"),
	phone: text(),
	avatarUrl: text("avatar_url"),
	role: userRole().default('patient').notNull(),
	marketingOptIn: boolean("marketing_opt_in").default(false).notNull(),
	termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true, mode: 'string' }),
	healthDataConsentAt: timestamp("health_data_consent_at", { withTimezone: true, mode: 'string' }),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	// schema.ts only mirrors Supabase: the live policies (Supabase dashboard / docs/sql) are the
	// source of truth, and this list is edited by hand to match them, never pushed (no drizzle-kit).
	pgPolicy("profiles_update_own", { as: "permissive", for: "update", to: ["authenticated"], using: sql`(( SELECT auth.uid() AS uid) = id)`, withCheck: sql`(( SELECT auth.uid() AS uid) = id)` }),
	pgPolicy("profiles_select_my_patients", { as: "permissive", for: "select", to: ["authenticated"], using: sql`(EXISTS ( SELECT 1 FROM bookings b WHERE ((b.patient_id = profiles.id) AND (b.practitioner_id = current_practitioner_id()))))` }),
	pgPolicy("profiles_select_admin", { as: "permissive", for: "select", to: ["authenticated"], using: sql`is_admin()` }),
	pgPolicy("profiles_select_own", { as: "permissive", for: "select", to: ["authenticated"], using: sql`(( SELECT auth.uid() AS uid) = id)` }),
]);

// Edited by hand to match the Supabase SQL; no drizzle-kit. Only signed-in members book now, but
// legacy guest bookings remain: patient_id is null on those, with name, phone and email
// snapshotted from the old form, so patient_id stays nullable and every reader must cope with
// null. Not expressible here, so not mirrored: the exclusion constraint no_double_booking
//   EXCLUDE USING gist (practitioner_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
//   WHERE (status <> 'cancelled')
// which is the only guarantee against two bookings for one practitioner at once.
export const bookings = pgTable("bookings", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reference: text().notNull().default(sql`upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))`),
	patientId: uuid("patient_id"),
	practitionerId: uuid("practitioner_id").notNull(),
	serviceId: uuid("service_id").notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }).notNull(),
	consultationType: consultationType("consultation_type").notNull(),
	status: bookingStatus().default('pending_payment').notNull(),
	pricePaise: integer("price_paise").notNull(),
	holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true, mode: 'string' }).default(sql`(now() + '00:15:00'::interval)`),
	meetingUrl: text("meeting_url"),
	notes: text(),
	idempotencyKey: text("idempotency_key"),
	rescheduledFrom: uuid("rescheduled_from"),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
	cancelledBy: uuid("cancelled_by"),
	cancelReason: text("cancel_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	patientName: text("patient_name"),
	patientPhone: text("patient_phone"),
	patientEmail: text("patient_email"),
	paymentMode: text("payment_mode").$type<'pay_at_clinic' | 'online'>().default('pay_at_clinic').notNull(),
	consentAt: timestamp("consent_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("idx_bookings_hold").using("btree", table.holdExpiresAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(status = 'pending_payment'::booking_status)`),
	index("idx_bookings_patient").using("btree", table.patientId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_bookings_patient_phone").using("btree", table.patientPhone.asc().nullsLast().op("text_ops"), table.startsAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_bookings_starts_at").using("btree", table.startsAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(status <> 'cancelled'::booking_status)`),
	index("idx_bookings_practitioner_time").using("btree", table.practitionerId.asc().nullsLast().op("uuid_ops"), table.startsAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_bookings_service").using("btree", table.serviceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.cancelledBy],
		foreignColumns: [profiles.id],
		name: "bookings_cancelled_by_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.patientId],
		foreignColumns: [profiles.id],
		name: "bookings_patient_id_fkey"
	}).onDelete("restrict"),
	foreignKey({
		columns: [table.practitionerId],
		foreignColumns: [practitioners.id],
		name: "bookings_practitioner_id_fkey"
	}).onDelete("restrict"),
	foreignKey({
		columns: [table.rescheduledFrom],
		foreignColumns: [table.id],
		name: "bookings_rescheduled_from_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.serviceId],
		foreignColumns: [services.id],
		name: "bookings_service_id_fkey"
	}).onDelete("restrict"),
	unique("bookings_reference_key").on(table.reference),
	unique("bookings_idempotency_key_key").on(table.idempotencyKey),
	pgPolicy("bookings_select", { as: "permissive", for: "select", to: ["authenticated"], using: sql`((( SELECT auth.uid() AS uid) = patient_id) OR (practitioner_id = current_practitioner_id()) OR is_admin())` }),
	check("bookings_check", sql`ends_at > starts_at`),
	check("bookings_notes_check", sql`char_length(notes) <= 500`),
	check("bookings_price_paise_check", sql`price_paise >= 0`),
	check("bookings_patient_name_check", sql`(char_length(patient_name) >= 2) AND (char_length(patient_name) <= 120)`),
	check("bookings_patient_phone_check", sql`(char_length(patient_phone) >= 10) AND (char_length(patient_phone) <= 16)`),
	check("bookings_patient_email_check", sql`char_length(patient_email) <= 254`),
	check("bookings_payment_mode_check", sql`payment_mode = ANY (ARRAY['pay_at_clinic'::text, 'online'::text])`),
	check("bookings_patient_identity_check", sql`(patient_id IS NOT NULL) OR ((patient_name IS NOT NULL) AND (patient_phone IS NOT NULL))`),
	check("bookings_cash_not_pending_check", sql`(payment_mode = 'online'::text) OR (status <> 'pending_payment'::booking_status)`),
]);

export const payments = pgTable("payments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	bookingId: uuid("booking_id").notNull(),
	razorpayOrderId: text("razorpay_order_id").notNull(),
	razorpayPaymentId: text("razorpay_payment_id"),
	amountPaise: integer("amount_paise").notNull(),
	refundedPaise: integer("refunded_paise").default(0).notNull(),
	currency: text().default('INR').notNull(),
	method: text(),
	status: paymentStatus().default('created').notNull(),
	failureReason: text("failure_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_payments_booking").using("btree", table.bookingId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.bookingId],
		foreignColumns: [bookings.id],
		name: "payments_booking_id_fkey"
	}).onDelete("restrict"),
	unique("payments_razorpay_order_id_key").on(table.razorpayOrderId),
	unique("payments_razorpay_payment_id_key").on(table.razorpayPaymentId),
	pgPolicy("payments_select", { as: "permissive", for: "select", to: ["authenticated"], using: sql`(is_admin() OR (EXISTS ( SELECT 1 FROM bookings b WHERE ((b.id = payments.booking_id) AND (b.patient_id = ( SELECT auth.uid() AS uid))))))` }),
	check("payments_amount_paise_check", sql`amount_paise >= 0`),
	check("payments_refunded_paise_check", sql`refunded_paise >= 0`),
]);

export const surveyResponses = pgTable("survey_responses", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	surveyId: uuid("survey_id").notNull(),
	userId: uuid("user_id").notNull(),
	bookingId: uuid("booking_id"),
	answers: jsonb().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_survey_responses_booking").using("btree", table.bookingId.asc().nullsLast().op("uuid_ops")),
	index("idx_survey_responses_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
		columns: [table.bookingId],
		foreignColumns: [bookings.id],
		name: "survey_responses_booking_id_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.surveyId],
		foreignColumns: [surveys.id],
		name: "survey_responses_survey_id_fkey"
	}).onDelete("restrict"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [profiles.id],
		name: "survey_responses_user_id_fkey"
	}).onDelete("cascade"),
	unique("survey_responses_survey_id_booking_id_key").on(table.surveyId, table.bookingId),
	pgPolicy("survey_responses_select", { as: "permissive", for: "select", to: ["authenticated"], using: sql`((( SELECT auth.uid() AS uid) = user_id) OR is_admin() OR (EXISTS ( SELECT 1 FROM bookings b WHERE ((b.id = survey_responses.booking_id) AND (b.practitioner_id = current_practitioner_id())))))` }),
]);

export const consultationRecords = pgTable("consultation_records", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	bookingId: uuid("booking_id").notNull(),
	practitionerId: uuid("practitioner_id").notNull(),
	summary: text(),
	prescription: jsonb(),
	followUpDate: date("follow_up_date"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_consultation_records_practitioner").using("btree", table.practitionerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.bookingId],
		foreignColumns: [bookings.id],
		name: "consultation_records_booking_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.practitionerId],
		foreignColumns: [practitioners.id],
		name: "consultation_records_practitioner_id_fkey"
	}).onDelete("restrict"),
	unique("consultation_records_booking_id_key").on(table.bookingId),
	pgPolicy("consultation_records_select", { as: "permissive", for: "select", to: ["authenticated"], using: sql`((practitioner_id = current_practitioner_id()) OR is_admin() OR (EXISTS ( SELECT 1 FROM bookings b WHERE ((b.id = consultation_records.booking_id) AND (b.patient_id = ( SELECT auth.uid() AS uid))))))` }),
]);

export const documents = pgTable("documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	ownerId: uuid("owner_id").notNull(),
	bookingId: uuid("booking_id"),
	uploadedBy: uuid("uploaded_by"),
	kind: text().default('report').notNull(),
	storageKey: text("storage_key").notNull(),
	fileName: text("file_name").notNull(),
	mimeType: text("mime_type"),
	sizeBytes: bigint("size_bytes", { mode: "number" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_documents_booking").using("btree", table.bookingId.asc().nullsLast().op("uuid_ops")),
	index("idx_documents_owner").using("btree", table.ownerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
		columns: [table.bookingId],
		foreignColumns: [bookings.id],
		name: "documents_booking_id_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.ownerId],
		foreignColumns: [profiles.id],
		name: "documents_owner_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.uploadedBy],
		foreignColumns: [profiles.id],
		name: "documents_uploaded_by_fkey"
	}).onDelete("set null"),
	unique("documents_storage_key_key").on(table.storageKey),
	pgPolicy("documents_select", { as: "permissive", for: "select", to: ["authenticated"], using: sql`((( SELECT auth.uid() AS uid) = owner_id) OR is_admin() OR (EXISTS ( SELECT 1 FROM bookings b WHERE ((b.id = documents.booking_id) AND (b.practitioner_id = current_practitioner_id())))))` }),
	check("documents_size_bytes_check", sql`size_bytes >= 0`),
]);

export const practitionerServices = pgTable("practitioner_services", {
	practitionerId: uuid("practitioner_id").notNull(),
	serviceId: uuid("service_id").notNull(),
}, (table) => [
	index("idx_practitioner_services_service").using("btree", table.serviceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.practitionerId],
		foreignColumns: [practitioners.id],
		name: "practitioner_services_practitioner_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.serviceId],
		foreignColumns: [services.id],
		name: "practitioner_services_service_id_fkey"
	}).onDelete("cascade"),
	primaryKey({ columns: [table.practitionerId, table.serviceId], name: "practitioner_services_pkey" }),
	pgPolicy("practitioner_services_public_read", { as: "permissive", for: "select", to: ["public"], using: sql`true` }),
]);
// Added by hand to match the table created in Supabase SQL (no drizzle-kit). A booking REQUEST:
// the clinic confirms it by phone or email; one open (new/contacted) request per user, service and date.
export const bookingRequests = pgTable("booking_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reference: text().notNull().default(sql`upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 8))`),
	userId: uuid("user_id").notNull(),
	serviceSlug: text("service_slug").notNull(),
	preferredDate: date("preferred_date", { mode: 'string' }).notNull(),
	timeWindow: text("time_window").$type<'morning' | 'afternoon' | 'evening' | 'any'>().notNull(),
	consultationType: consultationType("consultation_type").notNull(),
	contactName: text("contact_name").notNull(),
	contactPhone: text("contact_phone").notNull(),
	contactEmail: text("contact_email").notNull(),
	notes: text(),
	status: text().$type<'new' | 'contacted' | 'confirmed' | 'cancelled' | 'completed'>().default('new').notNull(),
	clinicNotes: text("clinic_notes"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_booking_requests_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_booking_requests_queue").using("btree", table.status.asc().nullsLast().op("text_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	uniqueIndex("uq_booking_requests_open").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.serviceSlug.asc().nullsLast().op("text_ops"), table.preferredDate.asc().nullsLast().op("date_ops")).where(sql`(status = ANY (ARRAY['new'::text, 'contacted'::text]))`),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [profiles.id],
			name: "booking_requests_user_id_fkey"
		}).onDelete("cascade"),
	unique("booking_requests_reference_key").on(table.reference),
	pgPolicy("booking_requests_select_own", { as: "permissive", for: "select", to: ["public"], using: sql`(( SELECT auth.uid() AS uid) = user_id)` }),
	check("booking_requests_contact_name_check", sql`(char_length(contact_name) >= 2) AND (char_length(contact_name) <= 80)`),
	check("booking_requests_contact_phone_check", sql`contact_phone ~ '^\\+91[6-9][0-9]{9}$'::text`),
	check("booking_requests_notes_check", sql`char_length(notes) <= 500`),
	check("booking_requests_status_check", sql`status = ANY (ARRAY['new'::text, 'contacted'::text, 'confirmed'::text, 'cancelled'::text, 'completed'::text])`),
	check("booking_requests_time_window_check", sql`time_window = ANY (ARRAY['morning'::text, 'afternoon'::text, 'evening'::text, 'any'::text])`),
]);

// Added by hand to match the table created in Supabase SQL (no drizzle-kit). Append-only record of
// consent to the Terms and Privacy Policy: updates are blocked by trigger trg_consent_logs_no_update
// (consent_logs_block_update), rows go when the profile is deleted.
export const consentLogs = pgTable("consent_logs", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "consent_logs_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: 9223372036854775807, cache: 1 }),
	userId: uuid("user_id").notNull(),
	action: text().$type<'granted' | 'withdrawn'>().notNull(),
	termsVersion: text("terms_version").notNull(),
	privacyVersion: text("privacy_version").notNull(),
	source: text().$type<'signup' | 'complete_profile' | 'profile'>().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_consent_logs_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.id.desc().nullsFirst().op("int8_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [profiles.id],
			name: "consent_logs_user_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("consent_logs_select_own", { as: "permissive", for: "select", to: ["authenticated"], using: sql`(( SELECT auth.uid() AS uid) = user_id)` }),
	check("consent_logs_action_check", sql`action = ANY (ARRAY['granted'::text, 'withdrawn'::text])`),
	check("consent_logs_source_check", sql`source = ANY (ARRAY['signup'::text, 'complete_profile'::text, 'profile'::text])`),
]);

// Mirrors docs/sql/rate-limits.sql. Supabase is the source of truth; this is edited by hand and
// never pushed (no drizzle-kit). Fixed-window counters, bumped by one atomic upsert in
// apps/web/src/backend/services/rateLimit.ts. `key` is "<scope>:<sha-256 hex>" (never a raw IP or
// email). RLS is on with no policy and no grants for anon/authenticated: only the server's direct
// connection touches it. Old windows are deleted by the pg_cron job in the SQL file.
export const rateLimits = pgTable("rate_limits", {
	key: text().notNull(),
	windowStart: timestamp("window_start", { withTimezone: true, mode: 'string' }).notNull(),
	count: integer().default(1).notNull(),
}, (table) => [
	primaryKey({ columns: [table.key, table.windowStart], name: "rate_limits_pkey" }),
	index("idx_rate_limits_window").using("btree", table.windowStart.asc().nullsLast().op("timestamptz_ops")),
	check("rate_limits_key_check", sql`char_length(key) <= 200`),
	check("rate_limits_count_check", sql`count >= 1`),
]);

// Server-only recovery proofs. See docs/sql/password-recovery-grants.sql.
export const recoveryGrants = pgTable("password_recovery_grants", {
	userId: uuid("user_id").primaryKey(),
	tokenHash: text("token_hash").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
});
