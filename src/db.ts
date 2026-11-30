import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

export interface Product {
  sku: string;
  label: string;
  oushodh_uuid: string;
  price: number;
  stock: number;
  needs_prescription: number;
}

export function openDb(path: string): Db {
  const db = new DatabaseSync(path);
  // label is the store's own name for the listing. needs_prescription is the store's own rule: the API has no such field.
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      sku TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      oushodh_uuid TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      needs_prescription INTEGER NOT NULL DEFAULT 0
    );
  `);
  return db;
}

// uuids are from the migration example's expected output (data/stock-list-matched.example.csv there).
const SEED: [string, string, string, number, number, number][] = [
  ["napa-500", "Napa 500 mg, strip", "01a1ba6f-f4d6-7143-ac84-9376f520eef8", 12, 80, 0],
  ["seclo-20", "Seclo 20 mg, strip", "01a1ba6f-f71d-74e9-9b5d-7078fe508a55", 70, 25, 0],
  ["ace-500", "Ace 500 mg, strip", "01a1ba6f-f258-7524-8967-572db5b736fc", 10, 0, 0],
  ["rivotril-05", "Rivotril 0.5 mg, strip", "01a1ba6f-f6df-742e-9902-157541188bf0", 100, 12, 1],
];

export function seed(db: Db): void {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number };
  if (n > 0) return;
  const insert = db.prepare("INSERT INTO products (sku, label, oushodh_uuid, price, stock, needs_prescription) VALUES (?, ?, ?, ?, ?, ?)");
  for (const row of SEED) insert.run(...row);
}
