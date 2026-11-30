import { connection } from "next/server";
import { sql } from "@/lib/db";
import { formatBaht, formatDateTH } from "@/lib/utils";
import { buildSortMapById, sortByProductId } from "@/lib/productOrder";
import Link from "next/link";

export default async function DashboardPage() {
  await connection();
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);

  const [todayOrders, monthOrders, unpaidOrders, stockData, products] = await Promise.all([
    sql`
      SELECT o.id, o.order_number, o.is_paid, c.name AS customer_name,
             COALESCE(SUM(ol.quantity * ol.unit_price), 0) AS total
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      LEFT JOIN order_lines ol ON ol.order_id = o.id
      WHERE o.order_date = ${todayStr} AND o.deleted_at IS NULL
      GROUP BY o.id, o.order_number, o.is_paid, c.name
      ORDER BY o.created_at DESC
    `,
    sql`
      SELECT o.id, COALESCE(SUM(ol.quantity * ol.unit_price), 0) AS total
      FROM orders o
      LEFT JOIN order_lines ol ON ol.order_id = o.id
      WHERE o.order_date >= ${firstOfMonth} AND o.order_date <= ${todayStr} AND o.deleted_at IS NULL
      GROUP BY o.id
    `,
    sql`
      SELECT o.id, o.customer_id, c.name AS customer_name,
             COALESCE(SUM(ol.quantity * ol.unit_price), 0) AS total
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      LEFT JOIN order_lines ol ON ol.order_id = o.id
      WHERE o.is_paid = false AND o.deleted_at IS NULL
      GROUP BY o.id, o.customer_id, c.name
    `,
    sql`SELECT product_id, name, total_remaining, low_stock_threshold, sort_order FROM product_stock`,
    sql`SELECT id, sort_order FROM products WHERE deleted_at IS NULL`,
  ]);

  // Last 7 days
  const last7Days: { date: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const rows = await sql`
      SELECT COALESCE(SUM(ol.quantity * ol.unit_price), 0) AS total
      FROM orders o
      LEFT JOIN order_lines ol ON ol.order_id = o.id
      WHERE o.order_date = ${ds} AND o.deleted_at IS NULL
    `;
    last7Days.push({ date: ds, total: Number(rows[0]?.total ?? 0) });
  }

  const todaySales = todayOrders.reduce((s, o) => s + Number(o.total), 0);
  const monthSales = monthOrders.reduce((s, o) => s + Number(o.total), 0);
  const totalUnpaid = unpaidOrders.reduce((s, o) => s + Number(o.total), 0);

  const unpaidByCustomer: Record<string, { name: string; total: number }> = {};
  for (const o of unpaidOrders) {
    const cid = o.customer_id as string;
    if (!unpaidByCustomer[cid]) unpaidByCustomer[cid] = { name: o.customer_name as string, total: 0 };
    unpaidByCustomer[cid].total += Number(o.total);
  }
  const unpaidList = Object.values(unpaidByCustomer).sort((a, b) => b.total - a.total).slice(0, 10);

  const sortMap = buildSortMapById(products as { id: string; sort_order: number | null }[]);
  const lowStockUnsorted = (stockData as { product_id: string; name: string; total_remaining: number; low_stock_threshold: number | null }[])
    .filter(p => p.low_stock_threshold !== null && p.total_remaining <= p.low_stock_threshold);
  const lowStock = sortByProductId(lowStockUnsorted, sortMap, p => p.product_id, p => p.name);

  const maxBar = Math.max(...last7Days.map(d => d.total), 1);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">แดชบอร์ด</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard title="ยอดขายวันนี้" value={`฿${formatBaht(todaySales)}`} sub={`${todayOrders.length} ออเดอร์`} color="blue" />
        <StatCard title="ยอดขายเดือนนี้" value={`฿${formatBaht(monthSales)}`} sub={`${monthOrders.length} ออเดอร์`} color="green" />
        <StatCard title="ยอดค้างชำระรวม" value={`฿${formatBaht(totalUnpaid)}`} sub={`${unpaidOrders.length} ออเดอร์`} color="yellow" />
        <StatCard title="สต็อคใกล้หมด" value={String(lowStock.length)} sub="รายการ" color={lowStock.length > 0 ? "red" : "gray"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-700 mb-4">ยอดขาย 7 วันล่าสุด</h2>
          <div className="flex items-end gap-2 h-32">
            {last7Days.map(({ date, total }) => {
              const h = maxBar > 0 ? (total / maxBar) * 100 : 0;
              const isToday = date === todayStr;
              const d = new Date(date);
              const label = `${d.getDate()}/${d.getMonth() + 1}`;
              return (
                <div key={date} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex flex-col justify-end" style={{ height: "96px" }}>
                    <div className={`w-full rounded-t transition-all ${isToday ? "bg-blue-500" : "bg-blue-200"}`}
                      style={{ height: `${Math.max(h, 2)}%` }} title={`฿${formatBaht(total)}`} />
                  </div>
                  <div className={`text-xs ${isToday ? "font-bold text-blue-600" : "text-gray-500"}`}>{label}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-700 mb-4">⚠️ สต็อคใกล้หมด / หมด</h2>
          {lowStock.length === 0 ? (
            <p className="text-sm text-gray-400">ไม่มีสินค้าใกล้หมด</p>
          ) : (
            <div className="space-y-2">
              {lowStock.map(p => (
                <div key={p.product_id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 truncate flex-1 mr-2">{p.name}</span>
                  <span className={`font-semibold shrink-0 ${p.total_remaining === 0 ? "text-red-600" : "text-orange-500"}`}>
                    {p.total_remaining === 0 ? "หมด" : `${p.total_remaining} กล่อง`}
                  </span>
                </div>
              ))}
            </div>
          )}
          <Link href="/stock" className="text-xs text-blue-500 hover:underline mt-3 block">ดูสต็อคทั้งหมด →</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-700 mb-4">ยอดค้างชำระตามลูกค้า</h2>
          {unpaidList.length === 0 ? (
            <p className="text-sm text-gray-400">ไม่มียอดค้างชำระ</p>
          ) : (
            <div className="space-y-2">
              {unpaidList.map(c => (
                <div key={c.name} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 truncate flex-1 mr-2">{c.name}</span>
                  <span className="font-semibold text-yellow-600 shrink-0">฿{formatBaht(c.total)}</span>
                </div>
              ))}
            </div>
          )}
          <Link href="/orders?paid=false" className="text-xs text-blue-500 hover:underline mt-3 block">ดูออเดอร์ค้างชำระ →</Link>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-700 mb-4">ออเดอร์วันนี้</h2>
          {!todayOrders.length ? (
            <p className="text-sm text-gray-400">ยังไม่มีออเดอร์วันนี้</p>
          ) : (
            <div className="space-y-2">
              {todayOrders.slice(0, 8).map(o => (
                <div key={o.id as string} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-gray-500 text-xs font-mono shrink-0">{o.order_number as string}</span>
                    <span className="text-gray-700 truncate">{o.customer_name as string}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="font-medium">฿{formatBaht(Number(o.total))}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${o.is_paid ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                      {o.is_paid ? "ชำระแล้ว" : "ค้าง"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link href="/orders/new" className="text-xs text-blue-500 hover:underline mt-3 block">+ บันทึกออเดอร์ใหม่</Link>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, sub, color }: { title: string; value: string; sub: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    green: "bg-green-50 border-green-200 text-green-700",
    yellow: "bg-yellow-50 border-yellow-200 text-yellow-700",
    red: "bg-red-50 border-red-200 text-red-700",
    gray: "bg-gray-50 border-gray-200 text-gray-600",
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="text-xs font-medium opacity-75 mb-1">{title}</div>
      <div className="text-2xl font-bold mb-0.5">{value}</div>
      <div className="text-xs opacity-60">{sub}</div>
    </div>
  );
}
