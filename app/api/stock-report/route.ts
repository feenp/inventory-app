import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

function nextDayISO(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00+07:00");
  d.setDate(d.getDate() + 1);
  return d.toISOString();
}

function prevDay(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00+07:00");
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  if (!date) return NextResponse.json({ error: "Missing date" }, { status: 400 });

  const bangkokToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const isToday = date === bangkokToday;

  if (isToday) {
    const [productStock, todayLots, todayOrders] = await Promise.all([
      sql`SELECT product_id, name, low_stock_threshold, total_remaining, sort_order FROM product_stock ORDER BY sort_order NULLS LAST, name`,
      sql`SELECT product_id, boxes_received FROM lots WHERE date_received = ${date} AND deleted_at IS NULL`,
      sql`
        SELECT ol.quantity, l.product_id
        FROM orders o
        JOIN order_lines ol ON ol.order_id = o.id
        JOIN lots l ON l.id = ol.lot_id
        WHERE o.order_date = ${date} AND o.deleted_at IS NULL
      `,
    ]);

    const receivedMap: Record<string, number> = {};
    for (const lot of todayLots as { product_id: string; boxes_received: number }[]) {
      receivedMap[lot.product_id] = (receivedMap[lot.product_id] ?? 0) + Number(lot.boxes_received);
    }

    const soldMap: Record<string, number> = {};
    for (const line of todayOrders as { quantity: number; product_id: string }[]) {
      soldMap[line.product_id] = (soldMap[line.product_id] ?? 0) + Number(line.quantity);
    }

    const rows = (productStock as { product_id: string; name: string; low_stock_threshold: number | null; total_remaining: number; sort_order: number | null }[])
      .map(p => ({
        product_id: p.product_id,
        name: p.name,
        total_remaining: Number(p.total_remaining),
        low_stock_threshold: p.low_stock_threshold,
        opening: Number(p.total_remaining) - (receivedMap[p.product_id] ?? 0) + (soldMap[p.product_id] ?? 0),
        receivedToday: receivedMap[p.product_id] ?? 0,
        soldToday: soldMap[p.product_id] ?? 0,
      }));

    return NextResponse.json({ rows });
  } else {
    const yesterday = prevDay(date);
    const nextDayDate = nextDayISO(date);
    const nextDayYesterday = nextDayISO(yesterday);

    const [products, lots, orders, adjustments, prevLots, prevOrders, prevAdj] = await Promise.all([
      sql`SELECT id, name, low_stock_threshold, sort_order FROM products WHERE deleted_at IS NULL ORDER BY sort_order NULLS LAST, name`,
      sql`SELECT id, product_id, boxes_received, date_received FROM lots WHERE deleted_at IS NULL AND date_received <= ${date}`,
      sql`
        SELECT o.order_date, ol.lot_id, ol.quantity
        FROM orders o
        JOIN order_lines ol ON ol.order_id = o.id
        WHERE o.deleted_at IS NULL AND o.order_date <= ${date}
      `,
      sql`SELECT lot_id, quantity FROM stock_adjustments WHERE created_at < ${nextDayDate}::timestamptz`,
      sql`SELECT id, product_id, boxes_received FROM lots WHERE deleted_at IS NULL AND date_received <= ${yesterday}`,
      sql`
        SELECT ol.lot_id, ol.quantity
        FROM orders o
        JOIN order_lines ol ON ol.order_id = o.id
        WHERE o.deleted_at IS NULL AND o.order_date <= ${yesterday}
      `,
      sql`SELECT lot_id, quantity FROM stock_adjustments WHERE created_at < ${nextDayYesterday}::timestamptz`,
    ]);

    const lotProductMap: Record<string, string> = {};
    const receivedUpTo: Record<string, number> = {};
    const receivedOnDate: Record<string, number> = {};
    for (const lot of lots as { id: string; product_id: string; boxes_received: number; date_received: string }[]) {
      lotProductMap[lot.id] = lot.product_id;
      receivedUpTo[lot.product_id] = (receivedUpTo[lot.product_id] ?? 0) + Number(lot.boxes_received);
      if (lot.date_received === date) {
        receivedOnDate[lot.product_id] = (receivedOnDate[lot.product_id] ?? 0) + Number(lot.boxes_received);
      }
    }

    const soldUpTo: Record<string, number> = {};
    const soldOnDate: Record<string, number> = {};
    for (const line of orders as { order_date: string; lot_id: string; quantity: number }[]) {
      const pid = lotProductMap[line.lot_id];
      if (!pid) continue;
      soldUpTo[pid] = (soldUpTo[pid] ?? 0) + Number(line.quantity);
      if (line.order_date === date) soldOnDate[pid] = (soldOnDate[pid] ?? 0) + Number(line.quantity);
    }

    const adjByProduct: Record<string, number> = {};
    for (const adj of adjustments as { lot_id: string; quantity: number }[]) {
      const pid = lotProductMap[adj.lot_id];
      if (!pid) continue;
      adjByProduct[pid] = (adjByProduct[pid] ?? 0) + Number(adj.quantity);
    }

    const prevLotMap: Record<string, string> = {};
    const prevReceived: Record<string, number> = {};
    for (const lot of prevLots as { id: string; product_id: string; boxes_received: number }[]) {
      prevLotMap[lot.id] = lot.product_id;
      prevReceived[lot.product_id] = (prevReceived[lot.product_id] ?? 0) + Number(lot.boxes_received);
    }
    const prevSold: Record<string, number> = {};
    for (const line of prevOrders as { lot_id: string; quantity: number }[]) {
      const pid = prevLotMap[line.lot_id];
      if (!pid) continue;
      prevSold[pid] = (prevSold[pid] ?? 0) + Number(line.quantity);
    }
    const prevAdjMap: Record<string, number> = {};
    for (const adj of prevAdj as { lot_id: string; quantity: number }[]) {
      const pid = prevLotMap[adj.lot_id] ?? lotProductMap[adj.lot_id];
      if (!pid) continue;
      prevAdjMap[pid] = (prevAdjMap[pid] ?? 0) + Number(adj.quantity);
    }

    const rows = (products as { id: string; name: string; low_stock_threshold: number | null; sort_order: number | null }[])
      .map(p => ({
        product_id: p.id,
        name: p.name,
        total_remaining: (receivedUpTo[p.id] ?? 0) - (soldUpTo[p.id] ?? 0) + (adjByProduct[p.id] ?? 0),
        low_stock_threshold: p.low_stock_threshold,
        opening: (prevReceived[p.id] ?? 0) - (prevSold[p.id] ?? 0) + (prevAdjMap[p.id] ?? 0),
        receivedToday: receivedOnDate[p.id] ?? 0,
        soldToday: soldOnDate[p.id] ?? 0,
      }));

    return NextResponse.json({ rows });
  }
}
