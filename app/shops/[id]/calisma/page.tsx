"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";

type Product = { id: string; name: string; kind: string; temp: string | null; price: number; options: { id: string; name: string; price: number }[] };
type Seat = { id: string; label: string; free: boolean };
type Hold = { id: string; shop_id: string; shop_name: string; table_label: string; starts_at: string; ends_at: string };

function windowFor(hours: number, later: number) {
  const start = new Date(Date.now() + later * 60 * 60 * 1000);
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export default function WorkPage() {
  const params = useParams<{ id: string }>();
  const [shopName, setShopName] = useState("");
  const [work, setWork] = useState(true);
  const [hours, setHours] = useState(2);
  const [later, setLater] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [tableId, setTableId] = useState("");
  const [productId, setProductId] = useState("");
  const [optionId, setOptionId] = useState("");
  const [payment, setPayment] = useState("wallet");
  const [hold, setHold] = useState<Hold | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function loadSeats(nextHours = hours, nextLater = later) {
    const span = windowFor(nextHours, nextLater);
    const rows = await api<Seat[]>(`/api/shops/${params.id}/seats?starts=${encodeURIComponent(span.start)}&ends=${encodeURIComponent(span.end)}`);
    setSeats(rows);
    setTableId((current) => rows.find((seat) => seat.id === current && seat.free)?.id ?? rows.find((seat) => seat.free)?.id ?? "");
  }

  useEffect(() => {
    api<{ shop: { name: string; work_ready: boolean; outlets: boolean; wifi: string }; menu: Product[] }>(`/api/shops/${params.id}`).then((data) => {
      setShopName(data.shop.name);
      setWork(data.shop.work_ready && data.shop.outlets && data.shop.wifi === "strong");
      setProducts(data.menu);
    });
    api<Hold[]>("/api/reservations").then((rows) => setHold(rows.find((row) => row.shop_id === params.id) ?? null));
    loadSeats(2, 0).catch((err: Error) => setError(err.message));
  }, [params.id]);

  async function book() {
    setError("");
    setNote("");
    const span = windowFor(hours, later);
    const drink = products.find((product) => product.id === productId);
    try {
      await api(`/api/shops/${params.id}/reservations`, {
        method: "POST",
        body: { table_id: tableId, starts_at: span.start, ends_at: span.end, product_id: productId || null, option_id: optionId || null, payment },
      });
      const rows = await api<Hold[]>("/api/reservations");
      setHold(rows.find((row) => row.shop_id === params.id) ?? null);
      const together = drink?.kind === "bean" ? "Masa ve çekirdek birlikte geçti." : "Masa ve kahve birlikte geçti.";
      setNote(productId ? together : "Masa senin. Kahve sonra da eklenebilir.");
      await loadSeats(hours, later);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Masa ayrılamadı.");
    }
  }

  const drink = products.find((product) => product.id === productId);

  return (
    <div className="grid" style={{ maxWidth: 520 }}>
      <div>
        <h1>{shopName || "Çalışma masası"}</h1>
        <p className="muted">Seçtiğin saat için boş masalar. Süre 1, 2 veya 3 saat.</p>
      </div>
      {!work ? <p className="err">Bu dükkân çalışma masası ayırmıyor.</p> : null}
      {error ? <p className="err">{error}</p> : null}
      {hold ? (
        <p className="card row" style={{ justifyContent: "space-between" }}>
          <span>Masa {hold.table_label} · {when(hold.starts_at)}</span>
          <button className="btn" onClick={() => api(`/api/reservations/${hold.id}`, { method: "DELETE" }).then(() => { setHold(null); loadSeats(); })}>Vazgeç</button>
        </p>
      ) : null}
      {work ? (
        <>
          <div className="row">
            {[0, 1, 2].map((value) => (
              <button key={value} className={later === value ? "btn dark" : "btn"} onClick={() => { setLater(value); loadSeats(hours, value); }}>
                {value === 0 ? "Şimdi" : `${value} saat sonra`}
              </button>
            ))}
          </div>
          <div className="row">
            {[1, 2, 3].map((value) => (
              <button key={value} className={hours === value ? "btn dark" : "btn"} onClick={() => { setHours(value); loadSeats(value, later); }}>{value} saat</button>
            ))}
          </div>
          <div className="grid two">
            {seats.map((seat) => (
              <button key={seat.id} className={tableId === seat.id ? "btn solid" : "btn"} disabled={!seat.free} onClick={() => setTableId(seat.id)}>
                Masa {seat.label} · {seat.free ? "Boş" : "Dolu"}
              </button>
            ))}
          </div>
          <label className="muted">İstersen masayla birlikte
            <select className="btn" style={{ width: "100%", borderRadius: 12, marginTop: 4 }} value={productId} onChange={(event) => { setProductId(event.target.value); setOptionId(""); }}>
              <option value="">Kahve yok, yalnız masa</option>
              {([["hot", "Sıcak"], ["cold", "Soğuk"], ["bean", "Çekirdek"]] as const).map(([key, label]) => {
                const items = products.filter((product) => (product.kind === "bean" ? "bean" : product.temp) === key);
                if (!items.length) return null;
                return (
                  <optgroup key={key} label={label}>
                    {items.map((product) => <option key={product.id} value={product.id}>{product.name} · {money(product.price)}</option>)}
                  </optgroup>
                );
              })}
            </select>
          </label>
          {drink && drink.options.length ? (
            <div className="row">
              {drink.options.filter((option) => option.name !== "Yok").map((option) => (
                <button key={option.id} className={optionId === option.id ? "btn solid" : "btn"} onClick={() => setOptionId(option.id)}>{option.name}</button>
              ))}
            </div>
          ) : null}
          {productId ? (
            <div className="row">
              <button className={payment === "wallet" ? "btn solid" : "btn"} onClick={() => setPayment("wallet")}>Cüzdan</button>
              <button className={payment === "card" ? "btn solid" : "btn"} onClick={() => setPayment("card")}>Kart</button>
            </div>
          ) : null}
          <button className="btn solid" disabled={!tableId} onClick={book}>
            {productId ? (drink?.kind === "bean" ? "Masayı ve çekirdeği ayır" : "Masayı ve kahveyi ayır") : "Masayı ayır"}
          </button>
        </>
      ) : null}
      {note ? <p style={{ color: "#7a3e24" }}>{note}</p> : null}
    </div>
  );
}
