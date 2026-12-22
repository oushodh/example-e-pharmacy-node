import type { MedicineDetail } from "@oushodh/sdk";
import type { Product } from "./db.ts";

export const esc = (v: unknown) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
  `<title>${esc(title)}</title><style>body{font:16px/1.5 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}` +
  `dt{font-weight:600;margin-top:.5rem}img{max-width:12rem}</style></head><body>${body}</body></html>`;

const money = (n: number) => `${n} BDT`;
const stockText = (p: Product) => (p.stock > 0 ? `${p.stock} in stock` : "Out of stock");

export function listPage(products: Product[]): string {
  const rows = products
    .map(
      (p) =>
        `<li><a href="/products/${encodeURIComponent(p.sku)}">${esc(p.label)}</a> - ${money(p.price)}, ${stockText(p)}` +
        `${p.needs_prescription ? " (prescription needed)" : ""}</li>`,
    )
    .join("");
  return page("Shop", `<h1>Shop</h1><ul>${rows}</ul>`);
}

/** Renders a field only when it has a value. A null is left out, never shown as 0. */
const dt = (name: string, value: unknown) => (value === null || value === undefined || value === "" ? "" : `<dt>${esc(name)}</dt><dd>${esc(value)}</dd>`);

function priceLines(m: MedicineDetail): string[] {
  const p = m.prices;
  if (!p) return [];
  const cur = p.currency || "BDT";
  const out: string[] = [];
  if (p.unit) out.push(`Per unit: ${p.unit.amount} ${cur} (source: ${p.unit.source})`);
  for (const s of p.sizes ?? []) out.push(`${s.size ?? "Size"}: ${s.amount} ${cur} (source: ${s.source})`);
  if (p.strip) out.push(`Strip${p.strip.units ? ` of ${p.strip.units}` : ""}: ${p.strip.amount} ${cur} (source: ${p.strip.source})`);
  for (const k of p.packs ?? []) out.push(`${k.label}: ${k.amount} ${cur} (source: ${k.source})`);
  return out;
}

export function productPage(p: Product, m: MedicineDetail | null, imageSrc: string | null): string {
  const own =
    `<h2>Our price and stock</h2><dl>${dt("Price", money(p.price))}${dt("Stock", stockText(p))}` +
    `${p.needs_prescription ? dt("Prescription", "Needed. Our own rule for this product.") : ""}</dl>`;

  if (!m) {
    return page(p.label, `<h1>${esc(p.label)}</h1><p>Medicine details are unavailable right now. Please try again later.</p>${own}<p><a href="/">Back</a></p>`);
  }

  const prices = priceLines(m);
  const details =
    `<dl>${dt("Generic", m.generic_name)}${dt("Strength", m.strength)}${dt("Dosage form", m.dosage_form)}` +
    `${dt("Manufacturer", m.manufacturer?.name)}${dt("Pack size", [m.size, m.unit].filter(Boolean).join(" "))}</dl>` +
    (prices.length ? `<h2>Listed prices</h2><ul>${prices.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "");
  const img = imageSrc ? `<p><img src="${esc(imageSrc)}" alt="${esc(m.product_name)}"></p>` : "";

  return page(m.product_name, `<h1>${esc(m.product_name)}</h1>${img}${details}${own}<p><a href="/">Back</a></p>`);
}
