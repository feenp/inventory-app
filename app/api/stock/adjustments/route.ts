import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const dateFrom = searchParams.get("date_from");
  const dateTo = searchParams.get("date_to");

  const rows = await sql`
    SELECT quantity, reason
    FROM stock_adjustments
    WHERE (${dateFrom}::text IS NULL OR created_at::date >= ${dateFrom}::date)
      AND (${dateTo}::text IS NULL OR created_at::date <= ${dateTo}::date)
  `;
  return NextResponse.json({ adjustments: rows });
}

export async function POST(request: Request) {
  await connection();
  const { lot_id, quantity, reason, note } = await request.json();

  if (!lot_id || quantity === undefined || !reason) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const lots = await sql`SELECT l.id, l.lot_number, p.name AS product_name FROM lots l JOIN products p ON p.id = l.product_id WHERE l.id = ${lot_id}`;
  if (!lots.length) return NextResponse.json({ error: "Lot not found" }, { status: 404 });
  const lot = lots[0];

  const rows = await sql`
    INSERT INTO stock_adjustments (lot_id, quantity, reason, note)
    VALUES (${lot_id}, ${quantity}, ${reason}, ${note ?? null})
    RETURNING id
  `;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, after_data)
    VALUES (null, null, 'stock_adjust', 'lot', ${lot_id}, ${lot.lot_number as string},
            ${JSON.stringify({ quantity, reason, note: note ?? null, product: lot.product_name })})
  `;

  return NextResponse.json({ id: rows[0].id });
}
