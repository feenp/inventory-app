import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const rows = await sql`
    SELECT o.id, o.order_number, o.order_date, o.is_paid,
           COALESCE(SUM(ol.quantity * ol.unit_price), 0) AS total
    FROM orders o
    LEFT JOIN order_lines ol ON ol.order_id = o.id
    WHERE o.customer_id = ${id} AND o.deleted_at IS NULL
    GROUP BY o.id, o.order_number, o.order_date, o.is_paid
    ORDER BY o.order_date DESC, o.created_at DESC
  `;

  return NextResponse.json({ orders: rows });
}
