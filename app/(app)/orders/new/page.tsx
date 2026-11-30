import { connection } from "next/server";
import { sql } from "@/lib/db";
import NewOrderForm from "./NewOrderForm";

export default async function NewOrderPage() {
  await connection();
  const [customers, products, paymentChannels] = await Promise.all([
    sql`SELECT id, name FROM customers WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT id, name, standard_price FROM products WHERE deleted_at IS NULL ORDER BY name`,
    sql`SELECT id, name FROM payment_channels WHERE deleted_at IS NULL ORDER BY name`,
  ]);

  return (
    <NewOrderForm
      customers={customers as { id: string; name: string }[]}
      paymentChannels={paymentChannels as { id: string; name: string }[]}
    />
  );
}
