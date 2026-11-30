"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, BUSY, when } from "@/lib/client";

type Shop = {
  id: string;
  name: string;
  place: string;
  lat: number;
  lng: number;
  wifi: string;
  outlets: boolean;
  work_ready: boolean;
  busyness: string;
  open_seats: number;
  seat_window: string;
};
type Hold = { id: string; shop_name: string; shop_id: string; table_label: string; starts_at: string; ends_at: string };

function work(shop: Shop) {
  return shop.work_ready && shop.outlets && shop.wifi === "strong";
}

export default function ShopsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [stay, setStay] = useState<"all" | "quick" | "work">("all");
  const [view, setView] = useState<"list" | "map">("list");
  const [holds, setHolds] = useState<Hold[]>([]);
  const [error, setError] = useState("");

  function load() {
    api<Shop[]>("/api/shops").then(setShops).catch((err: Error) => setError(err.message));
    api<Hold[]>("/api/reservations").then(setHolds).catch(() => setHolds([]));
  }
  useEffect(load, []);

  const shown = shops.filter((shop) => {
    if (stay === "work") return work(shop);
    if (stay === "quick") return !shop.work_ready;
    return true;
  });

  return (
    <div className="grid">
      <div>
        <h1>Yakınındaki kahveciler</h1>
        <p className="muted">Hızlı kahve gel-al. Uzun oturma, prizli ve çalışmaya uygun dükkânları gösterir.</p>
      </div>
      {error ? <p className="err">{error}</p> : null}
      {holds.map((hold) => (
        <p key={hold.id} className="card row" style={{ justifyContent: "space-between" }}>
          <span>{hold.shop_name} · Masa {hold.table_label} · {when(hold.starts_at)}</span>
          <button className="btn" onClick={() => api(`/api/reservations/${hold.id}`, { method: "DELETE" }).then(load)}>Vazgeç</button>
        </p>
      ))}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row">
          <button className={stay === "all" ? "btn dark" : "btn"} onClick={() => setStay("all")}>Tümü</button>
          <button className={stay === "quick" ? "btn dark" : "btn"} onClick={() => setStay("quick")}>Hızlı kahve</button>
          <button className={stay === "work" ? "btn dark" : "btn"} onClick={() => setStay("work")}>Uzun oturma</button>
        </div>
        <div className="row">
          <button className={view === "list" ? "btn dark" : "btn"} onClick={() => setView("list")}>Liste</button>
          <button className={view === "map" ? "btn dark" : "btn"} onClick={() => setView("map")}>Harita</button>
        </div>
      </div>
      {view === "map" ? <Map shops={shown} /> : null}
      {shown.length === 0 ? <p className="muted">Bu süzgece uyan dükkân yok.</p> : null}
      {view === "list" ? (
        <div className="shop-grid">
          {shown.map((shop) => (
            <article key={shop.id} className="card">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2>{shop.name}</h2>
                <span className="chip">{shop.place}</span>
              </div>
              <p style={{ color: "#7a3e24" }}>{BUSY[shop.busyness]}</p>
              <div className="row">
                {work(shop) ? <span className="chip">Çalışmaya uygun</span> : null}
                {shop.outlets ? <span className="chip">Priz</span> : null}
                {shop.wifi === "strong" ? <span className="chip">Wi-Fi güçlü</span> : <span className="chip">Wi-Fi</span>}
                {!shop.work_ready ? <span className="chip">Gel-Al</span> : null}
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <Link href={`/shops/${shop.id}`} className="btn" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z" />
                    <path d="M16 10h2.2a2.2 2.2 0 0 1 0 4.4H16" />
                    <path d="M8 5.2c.5.9.5 1.5 0 2.3M11.2 5.2c.5.9.5 1.5 0 2.3" />
                  </svg>
                  Menü
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Map({ shops }: { shops: Shop[] }) {
  if (!shops.length) return null;
  const lats = shops.map((shop) => shop.lat);
  const lngs = shops.map((shop) => shop.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return (
    <div style={{ position: "relative", height: 280, background: "#f6efe6", border: "1px solid #e6d9cc", borderRadius: 24 }}>
      {shops.map((shop) => {
        const left = 12 + ((shop.lng - minLng) / (maxLng - minLng || 1)) * 76;
        const top = 12 + ((maxLat - shop.lat) / (maxLat - minLat || 1)) * 70;
        return (
          <Link key={shop.id} href={`/shops/${shop.id}`} style={{ position: "absolute", left: `${left}%`, top: `${top}%`, transform: "translate(-50%, -50%)", background: "#fff", border: "1px solid #d9c7b6", borderRadius: 12, padding: "4px 8px", fontSize: 12 }}>
            {shop.place}
            <span className="muted" style={{ display: "block" }}>{work(shop) ? "Çalışma" : "Gel-Al"}</span>
          </Link>
        );
      })}
    </div>
  );
}
