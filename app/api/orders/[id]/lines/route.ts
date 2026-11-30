import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { lines } = await request.json();

  await sql`DELETE FROM order_lines WHERE order_id = ${id}`;

  if (lines?.length) {
    await Promise.all(lines.map((l: { lot_id: string; quantity: number; unit_price: number; is_price_adjusted: boolean }) =>
      sql`
        INSERT INTO order_lines (order_id, lot_id, quantity, unit_price, is_price_adjusted)
        VALUES (${id}, ${l.lot_id}, ${l.quantity}, ${l.unit_price}, ${l.is_price_adjusted ?? false})
      `
    ));
  }

  return NextResponse.json({ ok: true });
}
