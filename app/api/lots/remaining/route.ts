import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  const rows = await sql`
    SELECT lr.lot_id, lr.lot_number, lr.product_id, lr.remaining_boxes,
           p.name AS product_name, p.standard_price
    FROM lot_remaining lr
    JOIN products p ON p.id = lr.product_id
    WHERE lr.deleted_at IS NULL AND lr.remaining_boxes > 0
    ORDER BY lr.lot_number
  `;
  return NextResponse.json({ lots: rows });
}
