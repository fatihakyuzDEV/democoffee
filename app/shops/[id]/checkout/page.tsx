"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, money } from "@/lib/client";

type Line = { id: string; name: string; qty: number; price: number; option_name: string | null; option_price: number | null };

export default function CheckoutPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [payment, setPayment] = useState("wallet");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Line[]>(`/api/cart?shop=${params.id}`).then(setLines).catch((err: Error) => setError(err.message));
  }, [params.id]);

  const total = lines.reduce((sum, line) => sum + (line.price + (line.option_price ?? 0)) * line.qty, 0);

  async function pay() {
    setError("");
    try {
      const order = await api<{ id: string }>("/api/orders", { method: "POST", body: { shop_id: params.id, payment } });
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ödeme olmadı.");
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h1>Ödeme</h1>
      <p className="muted">Sepet hesabına yazılı. Aynı müşteri başka telefonda da görür.</p>
      {lines.map((line) => (
        <p key={line.id} className="row" style={{ justifyContent: "space-between" }}>
          <span>{line.name} {line.option_name ? `· ${line.option_name}` : ""} × {line.qty}</span>
          <span>{money((line.price + (line.option_price ?? 0)) * line.qty)}</span>
        </p>
      ))}
      <p className="row" style={{ justifyContent: "space-between" }}><span>Toplam</span><strong>{money(total)}</strong></p>
      <div className="row">
        <button className={payment === "wallet" ? "btn solid" : "btn"} onClick={() => setPayment("wallet")}>Cüzdan</button>
        <button className={payment === "card" ? "btn solid" : "btn"} onClick={() => setPayment("card")}>Kart</button>
      </div>
      {error ? <p className="err">{error}</p> : null}
      <button className="btn solid" disabled={!lines.length} onClick={pay}>Öde</button>
    </div>
  );
}
