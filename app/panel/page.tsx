"use client";

import { useEffect, useState } from "react";
import { api, BUSY } from "@/lib/client";

type Shop = { id: string; name: string; place: string; busyness: string; open_seats: number };

export default function PanelPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  useEffect(() => { api<Shop[]>("/api/shops").then(setShops); }, []);
  return (
    <div className="grid">
      <h1>Genel panel</h1>
      {shops.map((shop) => (
        <article key={shop.id} className="card">
          <h2>{shop.name}</h2>
          <p className="muted">{shop.place} · {BUSY[shop.busyness]} · önümüzdeki 2 saat {shop.open_seats} masa</p>
        </article>
      ))}
    </div>
  );
}
