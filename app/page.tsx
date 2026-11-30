import Link from "next/link";

export default function HomePage() {
  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <h1>DemoCoffee</h1>
      <p>Karaköy, Kadıköy, Beşiktaş ve Nişantaşı. Menü, çalışma masası ve rehber.</p>
      <Link className="btn solid" href="/giris">Giriş</Link>
    </div>
  );
}
