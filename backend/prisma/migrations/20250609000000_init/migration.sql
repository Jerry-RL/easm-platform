-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "parent_id" UUID,
    "level" SMALLINT NOT NULL DEFAULT 1,
    "contact_name" VARCHAR(64),
    "contact_email" VARCHAR(128),
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(128) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "role" VARCHAR(32) NOT NULL,
    "org_id" UUID NOT NULL,
    "data_scope" VARCHAR(32) NOT NULL DEFAULT 'org_tree',
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "user_id" UUID,
    "org_id" UUID,
    "action" VARCHAR(64) NOT NULL,
    "resource_type" VARCHAR(32),
    "resource_id" VARCHAR(64),
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "detail" JSONB,
    "result" VARCHAR(20),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_clues" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "value" VARCHAR(512) NOT NULL,
    "description" TEXT,
    "authorized" BOOLEAN NOT NULL DEFAULT false,
    "authorized_at" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_clues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scan_tasks" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "scan_types" JSONB NOT NULL DEFAULT '[]',
    "options" JSONB NOT NULL DEFAULT '{}',
    "schedule_type" VARCHAR(20) NOT NULL DEFAULT 'once',
    "cron_expr" VARCHAR(64),
    "progress" JSONB NOT NULL DEFAULT '{}',
    "stats" JSONB NOT NULL DEFAULT '{}',
    "error_message" TEXT,
    "started_at" TIMESTAMPTZ(6),
    "finished_at" TIMESTAMPTZ(6),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "scan_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scan_task_clues" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "clue_id" UUID NOT NULL,

    CONSTRAINT "scan_task_clues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scan_task_logs" (
    "id" BIGSERIAL NOT NULL,
    "task_id" UUID NOT NULL,
    "level" VARCHAR(10) NOT NULL,
    "step" VARCHAR(32),
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scan_task_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assets" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "identifier" VARCHAR(512) NOT NULL,
    "domain" VARCHAR(256),
    "ip" VARCHAR(45),
    "port" INTEGER,
    "protocol" VARCHAR(16),
    "title" VARCHAR(512),
    "fingerprint" JSONB NOT NULL DEFAULT '{}',
    "ssl_cert" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(32) NOT NULL DEFAULT 'discovered',
    "category" VARCHAR(32) NOT NULL DEFAULT 'known',
    "importance" VARCHAR(16) NOT NULL DEFAULT 'medium',
    "owner_id" UUID,
    "business_system" VARCHAR(128),
    "source_clue_id" UUID,
    "source_task_id" UUID,
    "first_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ(6),
    "confirmed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_changes" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" UUID NOT NULL,
    "change_type" VARCHAR(32) NOT NULL,
    "field_name" VARCHAR(64),
    "old_value" JSONB,
    "new_value" JSONB,
    "detected_by" VARCHAR(32),
    "task_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_code_key" ON "organizations"("code");

-- CreateIndex
CREATE INDEX "idx_org_parent_id" ON "organizations"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_org_id" ON "users"("org_id");

-- CreateIndex
CREATE INDEX "idx_audit_user_id" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "idx_audit_created_at" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_clues_org_id" ON "asset_clues"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "idx_clues_org_type_value" ON "asset_clues"("org_id", "type", "value");

-- CreateIndex
CREATE INDEX "idx_scan_tasks_org_status" ON "scan_tasks"("org_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "scan_task_clues_task_id_clue_id_key" ON "scan_task_clues"("task_id", "clue_id");

-- CreateIndex
CREATE INDEX "idx_scan_task_logs_task_id" ON "scan_task_logs"("task_id");

-- CreateIndex
CREATE INDEX "idx_assets_org_id" ON "assets"("org_id");

-- CreateIndex
CREATE INDEX "idx_assets_type_status" ON "assets"("type", "status");

-- CreateIndex
CREATE INDEX "idx_assets_last_seen" ON "assets"("last_seen_at");

-- CreateIndex
CREATE UNIQUE INDEX "idx_assets_org_identifier" ON "assets"("org_id", "identifier");

-- CreateIndex
CREATE INDEX "idx_asset_changes_asset_id" ON "asset_changes"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_changes_created_at" ON "asset_changes"("created_at");

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_clues" ADD CONSTRAINT "asset_clues_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_clues" ADD CONSTRAINT "asset_clues_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_tasks" ADD CONSTRAINT "scan_tasks_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_tasks" ADD CONSTRAINT "scan_tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_task_clues" ADD CONSTRAINT "scan_task_clues_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "scan_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_task_clues" ADD CONSTRAINT "scan_task_clues_clue_id_fkey" FOREIGN KEY ("clue_id") REFERENCES "asset_clues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_task_logs" ADD CONSTRAINT "scan_task_logs_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "scan_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_source_clue_id_fkey" FOREIGN KEY ("source_clue_id") REFERENCES "asset_clues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_source_task_id_fkey" FOREIGN KEY ("source_task_id") REFERENCES "scan_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_changes" ADD CONSTRAINT "asset_changes_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
