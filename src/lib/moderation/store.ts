import { isDeepStrictEqual } from "node:util";

import { sql, type Insertable } from "kysely";

import type { Database } from "@db/schema";

import { getDb } from "@/lib/db/client";
import { getApp } from "@/lib/fanvue/api";
import type { ListingEvent } from "@/lib/fanvue/events";
import type { AppListingSummary } from "@/lib/fanvue/types";

import { SEVERITY_ORDER, worstSeverity } from "./queue";
import { checkListing, findDuplicates, type Issue, type Review, type Severity } from "./rules";

export type QueueRow = Pick<AppListingSummary, "uuid" | "name" | "developer" | "pricingType"> & {
  screenshotCount: number;
  severity: Severity | null;
};

export type QueuePage = {
  rows: QueueRow[];
  total: number;
};

export async function getReview(uuid: string): Promise<Review | null> {
  const review = await getDb().selectFrom("moderation_review").select(["listing", "issues"])
    .where("uuid", "=", uuid.toLowerCase()).executeTakeFirst();
  return review ?? null;
}

export async function getQueuePage(page: number, size: number): Promise<QueuePage> {
  const db = getDb();
  const [rows, count] = await Promise.all([
    db.selectFrom("moderation_review")
      .select([
        "uuid",
        "severity_rank",
        sql<string>`listing->>'name'`.as("name"),
        sql<QueueRow["developer"]>`listing->'developer'`.as("developer"),
        sql<QueueRow["pricingType"]>`listing->>'pricingType'`.as("pricingType"),
        sql<number>`jsonb_array_length(listing->'previewImageUrls')`.as("screenshotCount"),
      ])
      .orderBy("severity_rank").orderBy("uuid").limit(size).offset((page - 1) * size).execute(),
    db.selectFrom("moderation_review").select(({ fn }) => fn.countAll().as("total")).executeTakeFirstOrThrow(),
  ]);
  return {
    rows: rows.map(({ severity_rank, ...row }) => ({
      ...row,
      severity: SEVERITY_ORDER[severity_rank] ?? null,
    })),
    total: Number(count.total),
  };
}

export async function enqueueEvents(events: ListingEvent[]): Promise<void> {
  const newest = new Map<string, number>();
  for (const event of events) {
    const uuid = event.listingUuid.toLowerCase();
    newest.set(uuid, Math.max(newest.get(uuid) ?? 0, event.submission));
  }
  if (newest.size === 0) return;

  await getDb().insertInto("moderation_pending")
    .values([...newest].map(([uuid, submission]) => ({ uuid, submission })))
    .onConflict((conflict) => conflict.column("uuid").doUpdateSet(({ ref }) => ({
      submission: sql`greatest(moderation_pending.submission, ${ref("excluded.submission")})`,
    }))).execute();
}

/** Process one batch. The route serializes calls within the web process. */
export async function processPendingReviews(): Promise<boolean> {
  const db = getDb();
  const pending = await db.selectFrom("moderation_pending").selectAll().orderBy("uuid").limit(100).execute();
  if (pending.length === 0) return false;

  const stored = await db.selectFrom("moderation_review").select(["uuid", "submission", "listing", "issues"]).execute();
  const previous = new Map(stored.map((row) => [row.uuid, row]));
  const current = new Map(previous);
  const completed: typeof pending = [];
  const updated = new Set<string>();

  for (const event of pending) {
    const prior = previous.get(event.uuid);
    if (!prior || prior.submission < event.submission) {
      try {
        const listing = await getApp(event.uuid);
        if (!listing) throw new Error(`Listing ${event.uuid} could not be loaded`);
        current.set(event.uuid, { ...event, listing, issues: checkListing(listing) });
        updated.add(event.uuid);
      } catch (error) {
        console.error("Moderation listing fetch failed", error);
        continue;
      }
    }
    completed.push(event);
  }

  const writes: Insertable<Database["moderation_review"]>[] = [];
  if (updated.size > 0) {
    const rows = [...current.values()].sort((a, b) => a.uuid.localeCompare(b.uuid));
    const duplicates = findDuplicates(rows.map((row) => row.listing));
    for (const [index, row] of rows.entries()) {
      const issues: Issue[] = [
        ...row.issues.filter((issue) => issue.relatedListingUuid === undefined),
        ...(duplicates.get(index) ?? []),
      ];
      if (!updated.has(row.uuid) && isDeepStrictEqual(issues, row.issues)) continue;

      const severity = worstSeverity(issues);
      writes.push({
        uuid: row.uuid,
        submission: row.submission,
        listing: JSON.stringify(row.listing),
        issues: JSON.stringify(issues),
        severity_rank: severity === null ? SEVERITY_ORDER.length : SEVERITY_ORDER.indexOf(severity),
      });
    }
  }

  if (completed.length > 0) {
    await db.transaction().execute(async (trx) => {
      if (writes.length > 0) {
        await trx.insertInto("moderation_review").values(writes)
          .onConflict((conflict) => conflict.column("uuid").doUpdateSet(({ ref }) => ({
            submission: ref("excluded.submission"),
            listing: ref("excluded.listing"),
            issues: ref("excluded.issues"),
            severity_rank: ref("excluded.severity_rank"),
          }))).execute();
      }
      await trx.deleteFrom("moderation_pending")
        .where(({ eb, or, and }) => or(completed.map(({ uuid, submission }) => and([
          eb("uuid", "=", uuid),
          eb("submission", "<=", submission),
        ])))).execute();
    });
  }

  // Leave failures queued for the next delivery, without retrying in a tight loop.
  return completed.length === pending.length;
}
