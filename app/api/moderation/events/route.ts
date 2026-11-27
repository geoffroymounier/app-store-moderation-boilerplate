import { after } from "next/server";

import type { ListingEventBatch } from "@/lib/fanvue/events";
import { enqueueEvents, processPendingReviews } from "@/lib/moderation/store";

export const dynamic = "force-dynamic";

let worker = Promise.resolve();

export async function POST(request: Request) {
  const { events } = (await request.json()) as ListingEventBatch;
  await enqueueEvents(events);

  after(() => {
    worker = worker.then(async () => {
      while (await processPendingReviews()) {
        // Drain pending batches until the queue is empty or a batch fails.
      }
    }).catch((error) => console.error("Moderation worker failed", error));
    return worker;
  });

  return Response.json({ accepted: events.length }, { status: 202 });
}
