import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const year = parseInt(searchParams.get("year") ?? "0");
  const month = parseInt(searchParams.get("month") ?? "0"); // 0-indexed

  if (!year) return NextResponse.json({ error: "Missing year" }, { status: 400 });

  const firstDay = new Date(year, month, 1).toISOString().slice(0, 10);
  const lastDay = new Date(year, month + 1, 0).toISOString().slice(0, 10);

  const [orders, adjustments] = await Promise.all([
    sql`
      SELECT o.id, o.order_date, o.is_paid,
             c.name AS customer_name,
             ol.quantity, ol.unit_price,
             p.name AS product_name
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      JOIN order_lines ol ON ol.order_id = o.id
      JOIN lots l ON l.id = ol.lot_id
      JOIN products p ON p.id = l.product_id
      WHERE o.order_date >= ${firstDay} AND o.order_date <= ${lastDay} AND o.deleted_at IS NULL
    `,
    sql`
      SELECT sa.quantity, sa.reason
      FROM stock_adjustments sa
      WHERE sa.created_at >= ${firstDay}::date AND sa.created_at <= (${lastDay}::date + interval '1 day - 1 second')
    `,
  ]);

  type OrderLine = { id: string; order_date: string; is_paid: boolean; customer_name: string | null; quantity: number; unit_price: number; product_name: string };
  const typedOrders = orders as OrderLine[];

  // Aggregate by order id
  const orderMap: Record<string, { order_date: string; is_paid: boolean; customer_name: string | null; total: number; boxes: number }> = {};
  for (const row of typedOrders) {
    if (!orderMap[row.id]) orderMap[row.id] = { order_date: row.order_date, is_paid: row.is_paid, customer_name: row.customer_name, total: 0, boxes: 0 };
    orderMap[row.id].total += Number(row.quantity) * Number(row.unit_price);
    orderMap[row.id].boxes += Number(row.quantity);
  }
  const orderList = Object.values(orderMap);

  const totalSales = orderList.reduce((s, o) => s + o.total, 0);
  const collected = orderList.filter(o => o.is_paid).reduce((s, o) => s + o.total, 0);
  const unpaid = orderList.filter(o => !o.is_paid).reduce((s, o) => s + o.total, 0);
  const boxesSold = orderList.reduce((s, o) => s + o.boxes, 0);
  const orderCount = orderList.length;
  const avgPerOrder = orderCount > 0 ? totalSales / orderCount : 0;

  // Weekly breakdown
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekRanges: [number, number][] = [[1,7],[8,14],[15,21],[22,28],[29,daysInMonth]].filter(([s]) => s <= daysInMonth) as [number,number][];
  const weeklyData = weekRanges.map(([start, end]) => {
    const total = orderList.filter(o => {
      const d = new Date(o.order_date + "T00:00:00+07:00").getDate();
      return d >= start && d <= end;
    }).reduce((s, o) => s + o.total, 0);
    return { label: `${start}–${end}`, total };
  });

  // Top customers
  const custMap: Record<string, number> = {};
  for (const o of orderList) {
    const n = o.customer_name ?? "ไม่ระบุ";
    custMap[n] = (custMap[n] ?? 0) + o.total;
  }
  const sortedCusts = Object.entries(custMap).sort(([,a],[,b]) => b - a);
  const top5 = sortedCusts.slice(0, 5).map(([name, total]) => ({ name, total, share: totalSales > 0 ? total / totalSales * 100 : 0 }));
  const othersTotal = sortedCusts.slice(5).reduce((s, [,t]) => s + t, 0);
  const topCustomers = othersTotal > 0 ? [...top5, { name: "อื่นๆ", total: othersTotal, share: totalSales > 0 ? othersTotal / totalSales * 100 : 0 }] : top5;

  // Product data
  const prodMap: Record<string, { boxes: number; baht: number }> = {};
  for (const row of typedOrders) {
    const n = row.product_name ?? "ไม่ระบุ";
    if (!prodMap[n]) prodMap[n] = { boxes: 0, baht: 0 };
    prodMap[n].boxes += Number(row.quantity);
    prodMap[n].baht += Number(row.quantity) * Number(row.unit_price);
  }
  const productData = Object.entries(prodMap).map(([name, d]) => ({ name, ...d }));

  // Unpaid by customer
  const unpaidByCust: Record<string, number> = {};
  for (const o of orderList.filter(o => !o.is_paid)) {
    const n = o.customer_name ?? "ไม่ระบุ";
    unpaidByCust[n] = (unpaidByCust[n] ?? 0) + o.total;
  }
  const unpaidByCustomer = Object.entries(unpaidByCust).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);

  // Adjustments by reason
  const adjMap: Record<string, number> = {};
  for (const a of adjustments as { quantity: number; reason: string }[]) {
    adjMap[a.reason] = (adjMap[a.reason] ?? 0) + Number(a.quantity);
  }
  const adjByReason = Object.entries(adjMap).map(([reason, qty]) => ({ reason, qty }));

  return NextResponse.json({
    month, year, totalSales, orderCount, boxesSold, avgPerOrder, collected, unpaid,
    weeklyData, topCustomers, productData, unpaidByCustomer, adjByReason,
  });
}
