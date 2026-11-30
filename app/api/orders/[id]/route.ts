import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const body = await request.json();

  const existing = await sql`
    SELECT order_number, is_paid, payment_channel_id, note FROM orders WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const prev = existing[0];

  const isPaid = body.is_paid ?? prev.is_paid;
  const channelId = isPaid ? (body.payment_channel_id ?? prev.payment_channel_id) : null;
  const note = body.note !== undefined ? (body.note?.trim() || null) : prev.note;

  await sql`
    UPDATE orders SET is_paid = ${isPaid}, payment_channel_id = ${channelId ?? null}, note = ${note}
    WHERE id = ${id}
  `;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data, after_data)
    VALUES (null, null, 'edit', 'order', ${id}, ${prev.order_number as string},
            ${JSON.stringify({ is_paid: prev.is_paid, payment_channel_id: prev.payment_channel_id, note: prev.note })},
            ${JSON.stringify({ is_paid: isPaid, payment_channel_id: channelId, note })})
  `;

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const existing = await sql`
    SELECT order_number, is_paid FROM orders WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { order_number, is_paid } = existing[0];

  await sql`UPDATE orders SET deleted_at = now() WHERE id = ${id}`;

  await sql`
    INSERT INTO change_history (user_id, user_email, action, entity_type, entity_id, entity_label, before_data, extra)
    VALUES (null, null, 'delete', 'order', ${id}, ${order_number as string},
            ${JSON.stringify({ order_number, is_paid })},
            ${JSON.stringify({ return_stock: body.return_stock ?? null })})
  `;

  return NextResponse.json({ ok: true });
}
