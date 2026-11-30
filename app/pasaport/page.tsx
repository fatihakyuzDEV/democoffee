"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";

export default function PassportPage() {
  const [stamps, setStamps] = useState<{ label: string; times: number }[]>([]);
  useEffect(() => { api<{ label: string; times: number }[]>("/api/passport").then(setStamps); }, []);
  return (
    <div>
      <h1>Damak pasaportu</h1>
      {stamps.length === 0 ? <p className="muted">İptal edilmemiş bir çekirdek siparişi damgayı basar.</p> : null}
      <div className="grid two">
        {stamps.map((stamp) => (
          <article key={stamp.label} className="card"><h2>{stamp.label}</h2><p className="muted">{stamp.times} kez</p></article>
        ))}
      </div>
    </div>
  );
}
