-- CreateEnum
CREATE TYPE "AclRuleType" AS ENUM ('ip', 'cidr', 'user_agent');

-- CreateEnum
CREATE TYPE "AclRuleAction" AS ENUM ('allow', 'block');

-- CreateTable
CREATE TABLE "acl_rules" (
    "id" UUID NOT NULL,
    "type" "AclRuleType" NOT NULL,
    "value" TEXT NOT NULL,
    "action" "AclRuleAction" NOT NULL,
    "path_pattern" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "except_ips" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "acl_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "acl_rule_enabled_index" ON "acl_rules"("enabled");
