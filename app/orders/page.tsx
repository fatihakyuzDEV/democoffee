"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";

type Order = { id: string; status: string; total: number; created_at: string; shop_name: string; customer_name?: string };

const label: Record<string, string> = { received: "Alındı", preparing: "Hazırlanıyor", ready: "Hazır", completed: "Tamam", cancelled: "İptal" };

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Order[]>("/api/orders").then(setOrders).catch((err: Error) => setError(err.message));
  }, []);
  return (
    <div className="grid">
      <h1>Siparişler</h1>
      {error ? <p className="err">{error}</p> : null}
      {orders.length === 0 ? <p className="muted">Henüz sipariş yok.</p> : null}
      {orders.map((order) => (
        <Link key={order.id} href={`/orders/${order.id}`} className="card" style={{ display: "block" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>{order.shop_name}</h2>
            <span>{money(order.total)}</span>
          </div>
          <p className="muted">{label[order.status] ?? order.status} · {when(order.created_at)}{order.customer_name ? ` · ${order.customer_name}` : ""}</p>
        </Link>
      ))}
    </div>
  );
}
