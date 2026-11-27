import { ReviewQueue } from "@/components/ReviewQueue";
import { getQueuePage } from "@/lib/moderation/store";

export const dynamic = "force-dynamic";

function positiveInteger(value: string | string[] | undefined, fallback: number): number {
  const number = typeof value === "string" ? Number(value) : NaN;
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

export default async function ReviewQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; size?: string | string[] }>;
}) {
  const query = await searchParams;
  const size = Math.min(positiveInteger(query.size, 15), 50);
  const page = Math.min(positiveInteger(query.page, 1), Math.floor(Number.MAX_SAFE_INTEGER / size));
  const { rows, total } = await getQueuePage(page, size);

  return <ReviewQueue rows={rows} total={total} page={page} size={size} />;
}
