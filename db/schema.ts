import type { Generated, JSONColumnType } from "kysely";

import type { AppListing } from "@/lib/fanvue/types";
import type { Issue } from "@/lib/moderation/rules";

/**
 * The tables in the moderation database, as Kysely sees them. Each key is a
 * table name and each value describes its columns. Add a table here when you
 * add a migration for it, and `getDb()` knows about it.
 *
 * `Generated<T>` marks a column the database fills in, so inserts can leave
 * it out. `JSONColumnType<T>`, also from `kysely`, is for a `jsonb` column:
 * insert `JSON.stringify(value)` and read it back as `T`.
 */
export interface Database {
  example: ExampleTable;
  moderation_review: ModerationReviewTable;
  moderation_pending: PendingModerationTable;
}

/** The table from the worked-example migration. Nothing uses it. */
export interface ExampleTable {
  id: number;
  created_at: Generated<Date>;
  note: string | null;
}

interface PendingModerationTable {
  uuid: string;
  submission: number;
}

interface ModerationReviewTable extends PendingModerationTable {
  listing: JSONColumnType<AppListing>;
  issues: JSONColumnType<Issue[]>;
  severity_rank: number;
}
