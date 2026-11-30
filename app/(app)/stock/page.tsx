import { connection } from "next/server";
import { sql } from "@/lib/db";
import StockPage from "./StockClient";

export default async function Stock() {
  await connection();
  const products = await sql`SELECT id, name, standard_price FROM products WHERE deleted_at IS NULL ORDER BY name`;
  return <StockPage products={products as { id: string; name: string; standard_price: number | null }[]} />;
}
