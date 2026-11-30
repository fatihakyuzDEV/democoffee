"use client";

import { useEffect, useState } from "react";
import { api, money, when } from "@/lib/client";

type Row = { id: string; amount: number; direction: string; note: string; created_at: string };

export default function WalletPage() {
  const [balance, setBalance] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    api<{ balance: number; transactions: Row[] }>("/api/wallet").then((data) => {
      setBalance(data.balance);
      setRows(data.transactions);
    });
  }, []);
  return (
    <div className="grid" style={{ maxWidth: 520 }}>
      <h1>Cüzdan</h1>
      <p className="card" style={{ fontSize: "1.6rem" }}>{money(balance)}</p>
      {rows.map((row) => (
        <p key={row.id} className="row" style={{ justifyContent: "space-between" }}>
          <span>{row.note} · {when(row.created_at)}</span>
          <span>{row.direction === "credit" ? "+" : "−"}{money(row.amount)}</span>
        </p>
      ))}
    </div>
  );
}
