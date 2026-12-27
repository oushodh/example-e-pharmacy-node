import type { MedicineDetail, PriceAmount } from "@oushodh/sdk";
import type { Product } from "./db.ts";
import type { Errors, Values } from "./form.ts";

export const esc = (v: unknown) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const NO_KEY =
  `<p class="notice">Set <code>OUSHODH_API_KEY</code> in <code>.env</code>, then start again. Get a free key: ` +
  `<a href="https://app.oushodh.dev/keys">https://app.oushodh.dev/keys</a></p>`;

export const page = (title: string, body: string, hasKey: boolean) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/style.css">
<script type="module" src="/medicine-search.js"></script>
</head>
<body>
<header class="top"><a href="/">Shop</a><a href="/add">Add a product</a></header>
<main>
${hasKey ? "" : NO_KEY}
<h1>${esc(title)}</h1>
${body}
</main>
<footer>Not medical advice: the data describes medicines.</footer>
</body>
</html>`;

const money = (amount: number, currency = "BDT") =>
  `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${currency}`;
const stockText = (p: Product) => (p.stock > 0 ? `${p.stock} in stock` : "Out of stock");

export function listPage(products: Product[]): string {
  const rows = products.map(
    (p) =>
      `<li><a href="/products/${encodeURIComponent(p.sku)}">${esc(p.label)}</a><span>${money(p.price)}</span>` +
      `<span class="quiet">${stockText(p)}${p.needs_prescription ? ", prescription needed" : ""}</span></li>`,
  );
  return `<ul class="rows">${rows.join("")}</ul>`;
}

/** A field with no value is left out, never shown as 0. */
const fact = (name: string, value: unknown) =>
  value === null || value === undefined || value === "" ? "" : `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`;

function priceRows({ prices }: MedicineDetail): string {
  const row = (label: string, p: PriceAmount) =>
    `<li><span>${esc(label)}</span><span>${esc(money(p.amount, prices.currency))}</span>` +
    `<span class="quiet">Source: ${p.source === "dgda" ? "DGDA price list" : "another source"}</span></li>`;
  return [
    prices.unit ? row("One unit", prices.unit) : "",
    ...prices.sizes.map((p) => row(p.size ? `One unit, ${p.size}` : "One unit", p)),
    prices.strip ? row(prices.strip.units ? `Strip of ${prices.strip.units}` : "Strip", prices.strip) : "",
    ...prices.packs.map((p) => row(p.label, p)),
  ].join("");
}

export function productPage(p: Product, m: MedicineDetail | null, picture: string | null): string {
  const own =
    `<dl class="facts">${fact("Our price", money(p.price))}${fact("Stock", stockText(p))}${fact("SKU", p.sku)}` +
    `${p.needs_prescription ? fact("Prescription", "Needed. This is our own rule for this product.") : ""}</dl>` +
    `<h2>Medicine details</h2>`;
  if (!m) return `${own}<p class="notice">Medicine details are not available right now.</p>`;

  const prices = priceRows(m);
  return (
    own +
    (picture ? `<img class="picture" src="/images/${esc(picture)}" alt="${esc(m.product_name)}">` : "") +
    `<dl class="facts">${fact("Medicine", m.product_name)}${fact("Generic name", m.generic_name)}${fact("Strength", m.strength)}` +
    `${fact("Dosage form", m.dosage_form)}${fact("Manufacturer", m.manufacturer?.name)}` +
    `${fact("Pack", [m.size, m.unit].filter(Boolean).join(", "))}</dl>` +
    (prices ? `<h2>MRP</h2><ul class="rows">${prices}</ul>` : "")
  );
}

export function addPage(values: Values, errors: Errors): string {
  const wrong = (name: keyof Values) => (errors[name] ? ` aria-invalid="true" aria-describedby="${name}-error"` : "");
  const message = (name: keyof Values) => (errors[name] ? `<p class="error" id="${name}-error">${esc(errors[name])}</p>` : "");
  const field = (name: keyof Values, label: string, more = "") =>
    `<div class="field"><label for="${name}">${label}</label>` +
    `<input id="${name}" name="${name}" value="${esc(values[name])}" autocomplete="off"${more}${wrong(name)}>${message(name)}</div>`;

  return `<form method="post" action="/products" novalidate>
${Object.keys(errors).length ? `<p class="error" role="alert">The product is not saved. Check the marked fields.</p>` : ""}
<div class="field" data-medicine-search>
<label for="medicine">Medicine</label>
<input id="medicine" name="medicine" value="${esc(values.medicine)}" role="combobox" aria-expanded="false" aria-controls="medicine-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" maxlength="100"${wrong("medicine")}>
<input type="hidden" name="uuid" value="${esc(values.uuid)}">
<ul class="options" id="medicine-list" role="listbox" aria-label="Medicines" hidden></ul>
<p class="quiet" role="status"></p>
${message("medicine")}
</div>
${field("label", "Your name for the product", ` maxlength="120"`)}
${field("sku", "SKU", ` maxlength="40"`)}
${field("price", "Your price in BDT", ` inputmode="decimal"`)}
${field("stock", "Stock", ` inputmode="numeric"`)}
<label class="check"><input type="checkbox" name="needs_prescription" value="1"${values.needs_prescription ? " checked" : ""}>Needs a prescription (your own rule)</label>
<button type="submit">Save product</button>
</form>`;
}
