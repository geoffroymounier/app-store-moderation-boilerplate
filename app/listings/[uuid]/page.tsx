import { notFound } from "next/navigation";

import { ListingDetail } from "@/components/ListingDetail";
import { getReview } from "@/lib/moderation/store";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;

  const review = await getReview(uuid);
  if (!review) notFound();

  return <ListingDetail listing={review.listing} issues={review.issues} />;
}
