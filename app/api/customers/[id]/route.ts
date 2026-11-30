import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const existing = await sql`SELECT name FROM customers WHERE id = ${id} AND deleted_at IS NULL`;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const name = existing[0].name as string;

  await sql`UPDATE customers SET deleted_at = now() WHERE id = ${id}`;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data)
    VALUES (null, null, 'delete', 'customer', ${id}, ${name}, ${JSON.stringify({ name })})
  `;

  return NextResponse.json({ ok: true });
}
