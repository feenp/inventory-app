import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const lotNumber = searchParams.get("lot_number");
  if (!lotNumber) return NextResponse.json({ lot: null });

  const rows = await sql`
    SELECT lr.lot_id, lr.remaining_boxes, lr.product_id, p.name AS product_name
    FROM lot_remaining lr
    JOIN products p ON p.id = lr.product_id
    WHERE lr.lot_number = ${lotNumber}
  `;

  return NextResponse.json({ lot: rows[0] ?? null });
}
