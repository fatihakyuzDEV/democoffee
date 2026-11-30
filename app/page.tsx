import Link from "next/link";
import { display, sans } from "@/lib/fonts";

const places = [
  ["Karaköy", "Gel-al"],
  ["Kadıköy", "Çalışma masası"],
  ["Beşiktaş", "Çalışma masası"],
  ["Nişantaşı", "Gel-al"],
];

export default function HomePage() {
  return (
    <section className={`home ${sans.className}`}>
      <div className="home-copy">
        <p className={`home-kicker ${display.className}`}>Dört dükkân</p>
        <h1 className={display.className}>DemoCoffee</h1>
        <p className="home-lead">Karaköy, Kadıköy, Beşiktaş ve Nişantaşı. Menüyü aç, çalışma masası ayır, fincanı seç.</p>
        <Link className="btn solid" href="/giris">Giriş</Link>
      </div>
      <figure className="home-photo">
        <img src="/menu/espresso.jpg" alt="Beyaz fincanda espresso" />
      </figure>
      <ul className="home-places">
        {places.map(([name, note]) => (
          <li key={name}>
            <span className={display.className}>{name}</span>
            <small>{note}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
