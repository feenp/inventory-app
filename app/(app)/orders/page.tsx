import { connection } from "next/server";
import { sql } from "@/lib/db";
import OrdersTable from "./OrdersTable";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await connection();
  const params = await searchParams;

  const [customers, products] = await Promise.all([
    sql`SELECT id, name FROM customers WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT id, name FROM products WHERE deleted_at IS NULL ORDER BY name`,
  ]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">ออเดอร์ทั้งหมด</h1>
        <a href="/orders/new" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors">
          + บันทึกออเดอร์ใหม่
        </a>
      </div>
      <OrdersTable
        customers={customers as { id: string; name: string }[]}
        products={products as { id: string; name: string }[]}
        initialPaid={params.paid}
        initialSearch={params.search}
      />
    </div>
  );
}
