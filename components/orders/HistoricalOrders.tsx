import "server-only";
import Link from "next/link";
import { requireServiceClient } from "@/lib/supabase/storage";

type HistoricalOrder = {
  number: string; placedAt: string; customerName: string; email: string | null;
  status: string; financialStatus: string; paid: number; review: string | null;
  balance: number | null; items: { title: string; quantity: number }[];
};
const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);

export async function HistoricalOrders({ email, page = 1, reviews = false, admin = false }: {
  email?: string; page?: number; reviews?: boolean; admin?: boolean;
}) {
  const { data, error } = await requireServiceClient().rpc("read_shopify_history", {
    email_filter: admin ? null : email || "", page_number: page, reviews_only: admin && reviews,
  });
  if (error) {
    console.error("[history] read failed", error.code);
    return <p role="alert" className="text-muted">Historical purchases could not be loaded. Please try again later.</p>;
  }
  const result = data as { total: number; orders: HistoricalOrder[] };
  const path = admin ? "/admin/orders/history" : "/account";
  const href = (next: number) => `${path}?${admin ? "page" : "historyPage"}=${next}${reviews ? "&reviews=1" : ""}`;
  return <section className="mt-8 space-y-4">
    <p className="text-sm text-muted">{result.total} historical {result.total === 1 ? "order" : "orders"} from Shopify. Amounts show recorded payments after refunds in USD.</p>
    {result.orders.map(order => <details key={order.number} className="border border-border bg-obsidian p-5">
      <summary className="cursor-pointer text-white">{order.number} · {new Date(order.placedAt).toLocaleDateString("en-GB", { timeZone: "UTC" })} · {money(order.paid)}</summary>
      <div className="mt-4 space-y-2 text-sm text-muted">
        {admin && <p>{order.customerName} · {order.email || "No email recorded"}</p>}
        <p>Fulfilment — {order.status}. Payment — {order.financialStatus.replaceAll("_", " ")}.</p>
        {admin && order.review && <p className="text-ignition">Manual review — {order.review === "refund_owed" ? "Refund owed" : "Partial payment"} {money(Math.abs(order.balance || 0))}. Verify any external settlement before taking action.</p>}
        <ul>{order.items.map((item, index) => <li key={index}>{item.quantity} × {item.title}</li>)}</ul>
      </div>
    </details>)}
    <nav aria-label="Historical order pages" className="flex gap-6 text-white">
      {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
      {page * 25 < result.total && <Link href={href(page + 1)}>Next</Link>}
    </nav>
  </section>;
}
