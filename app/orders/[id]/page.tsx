"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";

type Order = { id: string; status: string; total: number; payment: string; created_at: string; shop_name: string; items: { id: string; name: string; option_name: string | null; qty: number; price: number }[] };
const label: Record<string, string> = { received: "Alındı", preparing: "Hazırlanıyor", ready: "Hazır", completed: "Tamam", cancelled: "İptal" };

export default function OrderPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  function load() {
    api<Order>(`/api/orders/${params.id}`).then(setOrder).catch((err: Error) => setError(err.message));
  }
  useEffect(load, [params.id]);

  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <h1>{order?.shop_name ?? "Sipariş"}</h1>
      {error ? <p className="err">{error}</p> : null}
      {order ? (
        <>
          <p className="muted">{label[order.status]} · {order.payment === "wallet" ? "Cüzdan" : "Kart"} · {when(order.created_at)}</p>
          {order.items.map((item) => (
            <p key={item.id} className="row" style={{ justifyContent: "space-between" }}>
              <span>{item.name} {item.option_name ? `· ${item.option_name}` : ""} × {item.qty}</span>
              <span>{money(item.price * item.qty)}</span>
            </p>
          ))}
          <p className="row" style={{ justifyContent: "space-between" }}><span>Toplam</span><strong>{money(order.total)}</strong></p>
          {order.status === "received" ? (
            <button className="btn" onClick={() => api(`/api/orders/${order.id}/cancel`, { method: "POST" }).then(load).catch((err: Error) => setError(err.message))}>İptal et</button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
