import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  await sql`UPDATE payment_channels SET deleted_at = now() WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
