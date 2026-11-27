import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.createTable("moderation_review")
    .addColumn("uuid", "text", (column) => column.primaryKey())
    .addColumn("submission", "integer", (column) => column.notNull())
    .addColumn("listing", "jsonb", (column) => column.notNull())
    .addColumn("issues", "jsonb", (column) => column.notNull())
    .addColumn("severity_rank", "integer", (column) => column.notNull())
    .execute();

  await db.schema.createIndex("moderation_queue_order")
    .on("moderation_review").columns(["severity_rank", "uuid"]).execute();

  await db.schema.createTable("moderation_pending")
    .addColumn("uuid", "text", (column) => column.primaryKey())
    .addColumn("submission", "integer", (column) => column.notNull())
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("moderation_pending").execute();
  await db.schema.dropTable("moderation_review").execute();
}
