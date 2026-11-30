import { NextResponse, connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  const channels = await sql`
    SELECT id, name FROM payment_channels WHERE deleted_at IS NULL ORDER BY name
  `;
  return NextResponse.json({ channels });
}

export async function POST(request: Request) {
  await connection();
  const { name } = await request.json();
  if (!name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const rows = await sql`INSERT INTO payment_channels (name) VALUES (${name.trim()}) RETURNING id`;
  return NextResponse.json({ id: rows[0].id });
}
