"use client";

import { useEffect, useState } from "react";
import { api, BUSY, type SessionUser, when } from "@/lib/client";

type Board = {
  shop: { id: string; name: string; busyness: string };
  orders: { id: string; status: string; customer_name: string; items: { name: string; option_name: string | null; qty: number }[] }[];
  reservations: { id: string; customer_name: string; table_label: string; starts_at: string; drink_id: string | null }[];
};
const next: Record<string, string> = { received: "preparing", preparing: "ready", ready: "completed" };
const label: Record<string, string> = { received: "Alındı", preparing: "Hazırlanıyor", ready: "Hazır" };

export default function BaristaPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let timer = 0;
    api<SessionUser>("/api/me").then((me) => {
      setUser(me);
      if (!me.shop_id) return;
      const pull = () => api<Board>(`/api/shops/${me.shop_id}/board`).then(setBoard).catch((err: Error) => setError(err.message));
      pull();
      timer = window.setInterval(pull, 3000);
    }).catch((err: Error) => setError(err.message));
    return () => window.clearInterval(timer);
  }, []);

  async function level(value: string) {
    if (!user?.shop_id) return;
    await api(`/api/shops/${user.shop_id}/busyness`, { method: "PUT", body: { level: value } });
  }
  async function move(id: string, to: string) {
    await api(`/api/orders/${id}/transition`, { method: "POST", body: { to } });
  }

  return (
    <div className="grid">
      <div>
        <h1>{board?.shop.name ?? "Barista panosu"}</h1>
        <p className="muted">{board ? BUSY[board.shop.busyness] : "Yükleniyor"}</p>
      </div>
      {error ? <p className="err">{error}</p> : null}
      <div className="row">
        {Object.entries(BUSY).map(([key, text]) => (
          <button key={key} className={board?.shop.busyness === key ? "btn solid" : "btn"} onClick={() => level(key).catch((err: Error) => setError(err.message))}>{text}</button>
        ))}
      </div>
      <section>
        <h2>Masalar</h2>
        {board?.reservations.length ? board.reservations.map((row) => (
          <p key={row.id} className="card">{row.customer_name} · Masa {row.table_label} · {when(row.starts_at)}{row.drink_id ? " · kahve de geçti" : ""}</p>
        )) : <p className="muted">Ayrılmış masa yok.</p>}
      </section>
      <section className="grid">
        <h2>Siparişler</h2>
        {board?.orders.length ? board.orders.map((order) => (
          <article key={order.id} className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2>{order.customer_name}</h2>
              <span className="chip">{label[order.status] ?? order.status}</span>
            </div>
            {order.items.map((item, index) => <p key={index} className="muted">{item.name} {item.option_name ? `· ${item.option_name}` : ""} × {item.qty}</p>)}
            <div className="row">
              {next[order.status] ? <button className="btn solid" onClick={() => move(order.id, next[order.status]).catch((err: Error) => setError(err.message))}>İleri</button> : null}
              <button className="btn" onClick={() => move(order.id, "cancelled").catch((err: Error) => setError(err.message))}>İptal</button>
            </div>
          </article>
        )) : <p className="muted">Açık sipariş yok.</p>}
      </section>
    </div>
  );
}
