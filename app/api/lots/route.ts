import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const lotNumber = searchParams.get("lot_number");

  if (lotNumber) {
    const rows = await sql`SELECT id FROM lots WHERE lot_number = ${lotNumber}`;
    return NextResponse.json({ lot: rows[0] ?? null });
  }

  const lots = await sql`SELECT lot_number FROM lots WHERE deleted_at IS NULL`;
  return NextResponse.json({ lots });
}

export async function POST(request: Request) {
  await connection();
  const { lot_number, product_id, date_received, boxes_received } = await request.json();

  const rows = await sql`
    INSERT INTO lots (lot_number, product_id, date_received, boxes_received)
    VALUES (${lot_number}, ${product_id}, ${date_received}, ${boxes_received})
    RETURNING id
  `;
  const { id } = rows[0];

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, after_data)
    VALUES (null, null, 'create', 'lot', ${id}, ${lot_number},
            ${JSON.stringify({ lot_number, product_id, date_received, boxes_received })})
  `;

  return NextResponse.json({ id });
}
