import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

type GlobalDb = { coffeeDb?: DatabaseSync };

function open(): DatabaseSync {
  const holder = globalThis as GlobalDb;
  if (holder.coffeeDb) return holder.coffeeDb;
  const dir = path.join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  const database = new DatabaseSync(path.join(dir, "coffee.db"));
  database.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(database);
  seed(database);
  holder.coffeeDb = database;
  return database;
}

function migrate(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL,
      name TEXT NOT NULL, role TEXT NOT NULL, shop_id TEXT, balance INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, place TEXT NOT NULL,
      lat REAL NOT NULL, lng REAL NOT NULL, wifi TEXT NOT NULL, outlets INTEGER NOT NULL,
      work_ready INTEGER NOT NULL, busyness TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL,
      kind TEXT NOT NULL, origin TEXT, brew TEXT, temp TEXT, position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS options (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tables (
      id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, label TEXT NOT NULL, work_spot INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cart_lines (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, shop_id TEXT NOT NULL,
      product_id TEXT NOT NULL, option_id TEXT, qty INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, shop_id TEXT NOT NULL, status TEXT NOT NULL,
      payment TEXT NOT NULL, total INTEGER NOT NULL, created_at TEXT NOT NULL, reservation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL, name TEXT NOT NULL, option_name TEXT,
      qty INTEGER NOT NULL, price INTEGER NOT NULL, origin TEXT
    );
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, shop_id TEXT NOT NULL, table_id TEXT NOT NULL,
      starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, status TEXT NOT NULL, order_id TEXT
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY, author_id TEXT NOT NULL, shop_id TEXT NOT NULL, product_id TEXT NOT NULL,
      option_name TEXT, title TEXT NOT NULL, steps TEXT NOT NULL,
      dose INTEGER NOT NULL, water INTEGER NOT NULL, seconds INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS likes (
      user_id TEXT NOT NULL, recipe_id TEXT NOT NULL, PRIMARY KEY (user_id, recipe_id)
    );
    CREATE TABLE IF NOT EXISTS saves (
      user_id TEXT NOT NULL, recipe_id TEXT NOT NULL, PRIMARY KEY (user_id, recipe_id)
    );
    CREATE TABLE IF NOT EXISTS follows (
      follower_id TEXT NOT NULL, followed_id TEXT NOT NULL, PRIMARY KEY (follower_id, followed_id)
    );
    CREATE TABLE IF NOT EXISTS ledger (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, amount INTEGER NOT NULL,
      direction TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
}

type Item = { name: string; price: number; kind: "drink" | "bean"; temp: "hot" | "cold" | null; origin: string | null; brew: string | null; syrup?: boolean };

function cup(name: string, price: number, temp: "hot" | "cold", brew: string | null = null, syrup = false): Item {
  return { name, price, kind: "drink", temp, origin: null, brew, syrup };
}
function bean(name: string, price: number, origin: string): Item {
  return { name, price, kind: "bean", temp: null, origin, brew: null };
}

const scale: Record<string, number> = { a: 1, b: 1.08, c: 1.05, d: 1.15 };
const menus: Record<string, Item[]> = {
  a: [
    cup("Espresso", 9000, "hot"),
    cup("Cortado", 11000, "hot"),
    cup("Filtre Kahve", 10000, "hot", "V60"),
    cup("Vanilla Latte", 14500, "hot", null, true),
    cup("Buzlu Americano", 10000, "cold"),
    cup("Cold Brew", 12000, "cold"),
    bean("Etiyopya Yirgacheffe", 9500, "Etiyopya"),
  ],
  b: [
    cup("Flat White", 13000, "hot"),
    cup("Filtre Kahve", 10000, "hot", "V60"),
    cup("Cortado", 11000, "hot"),
    cup("Espresso", 9000, "hot"),
    cup("Buzlu Latte", 14000, "cold"),
    cup("Cold Brew", 12000, "cold"),
    bean("Kenya Nyeri", 9800, "Kenya"),
  ],
  c: [
    cup("Filtre Kahve", 10000, "hot", "V60"),
    cup("Espresso", 9000, "hot"),
    cup("Flat White", 13000, "hot"),
    cup("Cold Brew", 12000, "cold"),
    cup("Buzlu Americano", 10000, "cold"),
    bean("Kolombiya Huila", 9200, "Kolombiya"),
  ],
  d: [
    cup("Vanilla Latte", 14500, "hot", null, true),
    cup("Flat White", 13000, "hot"),
    cup("Cortado", 11000, "hot"),
    cup("Buzlu Latte", 14000, "cold"),
    cup("Buzlu Americano", 10000, "cold"),
    bean("Etiyopya Yirgacheffe", 11000, "Etiyopya"),
  ],
};

function slug(name: string) {
  return name.toLocaleLowerCase("tr").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
}

function seed(database: DatabaseSync) {
  const row = database.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (row.n > 0) return;
  const priceOf = (shop: string, base: number) => Math.round((base * scale[shop]) / 50) * 50;
  const shops = [
    ["a", "A Coffee Shop", "a-coffee", "Karaköy", 41.0229, 28.9744, "ok", 0, 0],
    ["b", "B Coffee Shop", "b-coffee", "Kadıköy", 40.9901, 29.0292, "strong", 1, 1],
    ["c", "C Coffee Shop", "c-coffee", "Beşiktaş", 41.0422, 29.007, "strong", 1, 1],
    ["d", "D Coffee Shop", "d-coffee", "Nişantaşı", 41.0508, 28.9872, "ok", 1, 0],
  ] as const;
  const insertShop = database.prepare(
    "INSERT INTO shops (id, name, slug, place, lat, lng, wifi, outlets, work_ready, busyness) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'steady')",
  );
  const insertProduct = database.prepare(
    "INSERT INTO products (id, shop_id, name, price, kind, origin, brew, temp, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const insertOption = database.prepare("INSERT INTO options (id, product_id, name, price) VALUES (?, ?, ?, ?)");
  const insertTable = database.prepare("INSERT INTO tables (id, shop_id, label, work_spot) VALUES (?, ?, ?, ?)");
  const ids: Record<string, Record<string, string>> = {};
  database.exec("BEGIN");
  for (const shop of shops) {
    insertShop.run(...shop);
    ids[shop[0]] = {};
    menus[shop[0]].forEach((item, index) => {
      const id = `p-${shop[0]}-${slug(item.name)}`;
      ids[shop[0]][item.name] = id;
      insertProduct.run(id, shop[0], item.name, priceOf(shop[0], item.price), item.kind, item.origin, item.brew, item.temp, index);
      if (item.syrup) {
        insertOption.run(`o-${shop[0]}-yok`, id, "Yok", 0);
        insertOption.run(`o-${shop[0]}-vanilya`, id, "Vanilya", priceOf(shop[0], 700));
        insertOption.run(`o-${shop[0]}-karamel`, id, "Karamel", priceOf(shop[0], 700));
      }
    });
    for (const label of ["1", "2", "3", "Bar"]) {
      const work = shop[8] === 1 && (label === "1" || label === "2") ? 1 : 0;
      insertTable.run(`t-${shop[0]}-${label}`, shop[0], label, work);
    }
  }
  const insertUser = database.prepare(
    "INSERT INTO users (id, email, password, name, role, shop_id, balance) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  insertUser.run("customer", "customer@demo.local", "customer", "Demo Customer", "customer", null, 230700);
  insertUser.run("friend", "friend@demo.local", "friend", "Ege Aksoy", "customer", null, 50000);
  insertUser.run("ayse", "community-ayse@demo.local", "ayse", "Ayşe Demir", "customer", null, 80000);
  insertUser.run("kerem", "community-kerem@demo.local", "kerem", "Kerem Aydın", "customer", null, 40000);
  insertUser.run("deniz", "community-deniz@demo.local", "deniz", "Deniz Yılmaz", "customer", null, 40000);
  insertUser.run("platform", "platform@demo.local", "platform", "Genel yönetici", "platform", null, 0);
  for (const letter of ["a", "b", "c", "d"]) {
    insertUser.run(`${letter}-barista`, `${letter}.barista@demo.local`, `barista-${letter}`, `${letter.toUpperCase()} Barista`, "barista", letter, 0);
    insertUser.run(`${letter}-admin`, `${letter}.admin@demo.local`, `admin-${letter}`, `${letter.toUpperCase()} Admin`, "admin", letter, 0);
  }
  const insertRecipe = database.prepare(
    "INSERT INTO recipes (id, author_id, shop_id, product_id, option_name, title, steps, dose, water, seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  insertRecipe.run("recipe-ethiopia", "ayse", "a", ids.a["Etiyopya Yirgacheffe"], null, "18 gramda Etiyopya", "İlk 40 gramı beklet, sonra yavaş dök.", 18, 92, 180);
  insertRecipe.run("recipe-vanilla", "ayse", "a", ids.a["Vanilla Latte"], "Vanilya", "Vanilyalı akşam", "Sütü 60 dereceyi geçirme. Şurubu en son ekle.", 18, 93, 30);
  insertRecipe.run("recipe-kenya", "kerem", "b", ids.b["Kenya Nyeri"], null, "Kenya, kalın öğütüm", "Kalın öğüt, dört dakika demle.", 16, 94, 240);
  database.prepare("INSERT INTO likes (user_id, recipe_id) VALUES (?, ?)").run("kerem", "recipe-ethiopia");
  database.prepare("INSERT INTO likes (user_id, recipe_id) VALUES (?, ?)").run("deniz", "recipe-ethiopia");
  database.prepare("INSERT INTO saves (user_id, recipe_id) VALUES (?, ?)").run("deniz", "recipe-vanilla");
  database.prepare("INSERT INTO ledger (id, user_id, amount, direction, note, created_at) VALUES (?, ?, ?, 'credit', ?, ?)").run(
    "l-open",
    "customer",
    230700,
    "Açılış bakiyesi",
    new Date().toISOString(),
  );
  database.exec("COMMIT");
}

export function db() {
  return open();
}

export function nowIso() {
  return new Date().toISOString();
}
