import Link from "next/link";

import type { QueuePage } from "@/lib/moderation/store";

export function ReviewQueue({ rows, total, page, size }: QueuePage & { page: number; size: number }) {
  const lastPage = Math.max(1, Math.ceil(total / size));
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Review queue</h1>
      <p>{total} listings awaiting review. Open one to see the full listing.</p>

      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b">
            <th className="py-2 pr-4">App</th>
            <th className="py-2 pr-4">Developer</th>
            <th className="py-2 pr-4">Pricing</th>
            <th className="py-2 pr-4">Screenshots</th>
            <th className="py-2 pr-4">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ uuid, name, developer, pricingType, screenshotCount, severity }) => (
            <tr key={uuid} className="border-b">
              <td className="py-2 pr-4">
                <Link href={`/listings/${uuid}`} className="underline">
                  {name}
                </Link>
              </td>
              <td className="py-2 pr-4">{developer.handle ? `@${developer.handle}` : "-"}</td>
              <td className="py-2 pr-4">{pricingType}</td>
              <td className="py-2 pr-4">{screenshotCount}</td>
              <td className="py-2 pr-4">{severity ?? "No findings"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <nav aria-label="Queue pagination" className="flex gap-4">
        {page > 1 && <Link href={`?page=${Math.min(page - 1, lastPage)}&size=${size}`}>Previous</Link>}
        <span>{page <= lastPage ? `Page ${page} of ${lastPage}` : `Page ${page} is out of range`}</span>
        {page < lastPage && <Link href={`?page=${page + 1}&size=${size}`}>Next</Link>}
      </nav>
    </section>
  );
}
