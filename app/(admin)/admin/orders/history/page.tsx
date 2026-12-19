import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminPage } from "@/components/admin/ui/AdminPage";
import { HistoricalOrders } from "@/components/orders/HistoricalOrders";

export const dynamic = "force-dynamic";
export default async function HistoryPage({ searchParams: pendingSearchParams }: { searchParams: Promise<{ page?: string; reviews?: string }> }) {
  const searchParams = await pendingSearchParams;
  await requireAdmin();
  const page = Math.max(1, Math.min(100000, Number.parseInt(searchParams.page || "1", 10) || 1));
  return <AdminPage title="Historical orders" description="Shopify purchases and financial records" actions={<>
    <Link href="/admin/orders">Current orders</Link>
    <Link href="/admin/orders/history">All historical orders</Link>
    <Link href="/admin/orders/history?reviews=1">Manual reviews</Link>
  </>}><HistoricalOrders admin page={page} reviews={searchParams.reviews === "1"} /></AdminPage>;
}
