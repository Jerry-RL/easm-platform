-- MVP3: vulnerabilities, risks, tickets, asset relations

ALTER TABLE "alerts" ADD COLUMN IF NOT EXISTS "ticket_id" UUID;

CREATE TABLE IF NOT EXISTS "vulnerabilities" (
    "id" UUID NOT NULL,
    "cve_id" VARCHAR(32) NOT NULL,
    "title" VARCHAR(512),
    "description" TEXT,
    "cvss_score" DECIMAL(3,1),
    "severity" VARCHAR(16),
    "affected_products" JSONB NOT NULL DEFAULT '[]',
    "references" JSONB NOT NULL DEFAULT '[]',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "vulnerabilities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "vulnerabilities_cve_id_key" ON "vulnerabilities"("cve_id");

CREATE TABLE IF NOT EXISTS "risks" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "title" VARCHAR(256) NOT NULL,
    "description" TEXT,
    "severity" VARCHAR(16) NOT NULL,
    "score" DECIMAL(5,2),
    "cve_id" VARCHAR(32),
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "remediation" TEXT,
    "detected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fixed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "risks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_risks_org_asset_cve" ON "risks"("org_id", "asset_id", "cve_id");
CREATE INDEX IF NOT EXISTS "idx_risks_org_severity" ON "risks"("org_id", "severity");
CREATE INDEX IF NOT EXISTS "idx_risks_asset_id" ON "risks"("asset_id");
CREATE INDEX IF NOT EXISTS "idx_risks_status" ON "risks"("status");

CREATE TABLE IF NOT EXISTS "asset_relations" (
    "id" UUID NOT NULL,
    "source_asset_id" UUID NOT NULL,
    "target_asset_id" UUID NOT NULL,
    "relation_type" VARCHAR(32) NOT NULL,
    "weight" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_relations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_relations_unique" ON "asset_relations"("source_asset_id", "target_asset_id", "relation_type");
CREATE INDEX IF NOT EXISTS "idx_relations_source" ON "asset_relations"("source_asset_id");
CREATE INDEX IF NOT EXISTS "idx_relations_target" ON "asset_relations"("target_asset_id");

CREATE TABLE IF NOT EXISTS "attack_paths" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "name" VARCHAR(128),
    "entry_asset_id" UUID NOT NULL,
    "target_asset_id" UUID NOT NULL,
    "path_nodes" JSONB NOT NULL DEFAULT '[]',
    "path_edges" JSONB NOT NULL DEFAULT '[]',
    "risk_score" DECIMAL(5,2),
    "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attack_paths_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_attack_paths_org_id" ON "attack_paths"("org_id");

CREATE TABLE IF NOT EXISTS "tickets" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "ticket_no" VARCHAR(32) NOT NULL,
    "title" VARCHAR(256) NOT NULL,
    "description" TEXT,
    "priority" VARCHAR(16) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "assignee_id" UUID,
    "creator_id" UUID,
    "sla_hours" INTEGER,
    "due_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "verify_result" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "tickets_ticket_no_key" ON "tickets"("ticket_no");
CREATE INDEX IF NOT EXISTS "idx_tickets_org_status" ON "tickets"("org_id", "status");
CREATE INDEX IF NOT EXISTS "idx_tickets_assignee" ON "tickets"("assignee_id");
CREATE INDEX IF NOT EXISTS "idx_tickets_due_at" ON "tickets"("due_at");

CREATE TABLE IF NOT EXISTS "ticket_relations" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "relation_type" VARCHAR(32) NOT NULL,
    "relation_id" UUID NOT NULL,

    CONSTRAINT "ticket_relations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ticket_relations_ticket_id" ON "ticket_relations"("ticket_id");
CREATE INDEX IF NOT EXISTS "idx_ticket_relations_target" ON "ticket_relations"("relation_type", "relation_id");

CREATE TABLE IF NOT EXISTS "ticket_comments" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_comments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ticket_comments_ticket_id" ON "ticket_comments"("ticket_id");

CREATE TABLE IF NOT EXISTS "ticket_logs" (
    "id" BIGSERIAL NOT NULL,
    "ticket_id" UUID NOT NULL,
    "user_id" UUID,
    "action" VARCHAR(32) NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_ticket_logs_ticket_id" ON "ticket_logs"("ticket_id");

ALTER TABLE "alerts" ADD CONSTRAINT "alerts_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "risks" ADD CONSTRAINT "risks_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "risks" ADD CONSTRAINT "risks_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "risks" ADD CONSTRAINT "risks_cve_id_fkey" FOREIGN KEY ("cve_id") REFERENCES "vulnerabilities"("cve_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "asset_relations" ADD CONSTRAINT "asset_relations_source_asset_id_fkey" FOREIGN KEY ("source_asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "asset_relations" ADD CONSTRAINT "asset_relations_target_asset_id_fkey" FOREIGN KEY ("target_asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attack_paths" ADD CONSTRAINT "attack_paths_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attack_paths" ADD CONSTRAINT "attack_paths_entry_asset_id_fkey" FOREIGN KEY ("entry_asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attack_paths" ADD CONSTRAINT "attack_paths_target_asset_id_fkey" FOREIGN KEY ("target_asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ticket_relations" ADD CONSTRAINT "ticket_relations_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ticket_comments" ADD CONSTRAINT "ticket_comments_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ticket_comments" ADD CONSTRAINT "ticket_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ticket_logs" ADD CONSTRAINT "ticket_logs_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ticket_logs" ADD CONSTRAINT "ticket_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
