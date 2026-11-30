import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  const [productStock, lots, recentAdjustments] = await Promise.all([
    sql`
      SELECT product_id, name, low_stock_threshold, total_remaining, sort_order
      FROM product_stock
      ORDER BY sort_order NULLS LAST, name
    `,
    sql`
      SELECT lr.lot_id, lr.lot_number, lr.product_id, lr.date_received,
             lr.boxes_received, lr.boxes_sold, lr.adjustment_total, lr.remaining_boxes,
             lr.deleted_at,
             p.name AS product_name, p.standard_price
      FROM lot_remaining lr
      JOIN products p ON p.id = lr.product_id
      WHERE lr.deleted_at IS NULL
      ORDER BY lr.date_received DESC
    `,
    sql`
      SELECT sa.id, sa.lot_id, sa.quantity, sa.reason, sa.note, sa.created_at,
             l.lot_number, p.name AS product_name
      FROM stock_adjustments sa
      JOIN lots l ON l.id = sa.lot_id
      JOIN products p ON p.id = l.product_id
      ORDER BY sa.created_at DESC
      LIMIT 30
    `,
  ]);

  const lotsFormatted = lots.map(l => ({
    ...l,
    product: { name: l.product_name, standard_price: l.standard_price },
  }));

  const adjFormatted = recentAdjustments.map(a => ({
    id: a.id,
    lot_id: a.lot_id,
    quantity: Number(a.quantity),
    reason: a.reason,
    note: a.note,
    created_at: a.created_at,
    lot: {
      lot_number: a.lot_number,
      product: { name: a.product_name },
    },
  }));

  return NextResponse.json({ productStock, lots: lotsFormatted, recentAdjustments: adjFormatted });
}
