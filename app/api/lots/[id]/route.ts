import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const existing = await sql`
    SELECT lr.lot_number, lr.remaining_boxes FROM lot_remaining lr WHERE lr.lot_id = ${id}
  `;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { lot_number, remaining_boxes } = existing[0];

  await sql`UPDATE lots SET deleted_at = now() WHERE id = ${id}`;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data)
    VALUES (null, null, 'delete', 'lot', ${id}, ${lot_number as string},
            ${JSON.stringify({ lot_number, remaining_boxes })})
  `;

  return NextResponse.json({ ok: true });
}
