import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import type { Api } from "../src/client.ts";
import { openDb, seed } from "../src/db.ts";
import { createApp } from "../src/server.ts";

let failing = false;
let detail: Record<string, unknown> = {};
const fake = {
  async getMedicine() {
    if (failing) throw new Error("down");
    return detail;
  },
  async getImage() {
    return new Uint8Array([1, 2, 3]);
  },
} as unknown as Api;

const db = openDb(":memory:");
seed(db);
const server = createApp(db, fake, () => {});
let base = "";
before(() => new Promise<void>((ok) => server.listen(0, "127.0.0.1", () => ((base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`), ok()))));
after(() => server.close());

test("the list comes from our own table", async () => {
  const text = await (await fetch(base)).text();
  assert.match(text, /Napa 500 mg, strip/);
  assert.match(text, /Rivotril 0\.5 mg, strip<\/a> - 100 BDT, 12 in stock \(prescription needed\)/);
});

test("a product page shows live details and prices with their source, leaves null out, and escapes", async () => {
  detail = {
    product_name: "Napa <b>500</b>", generic_name: "Paracetamol", strength: "500 mg", dosage_form: "Tablet",
    manufacturer: null, size: null, unit: null,
    product_image: "http://api.test/v1/images/abc.jpg",
    prices: { currency: "BDT", unit: { amount: 1.2, source: "dgda" }, sizes: [], strip: null, packs: [] },
  };
  const text = await (await fetch(`${base}/products/napa-500`)).text();
  assert.match(text, /Napa &lt;b&gt;500&lt;\/b&gt;/);
  assert.doesNotMatch(text, /<b>500/);
  assert.match(text, /Per unit: 1\.2 BDT \(source: dgda\)/);
  assert.match(text, /<dt>Generic<\/dt><dd>Paracetamol<\/dd>/);
  assert.doesNotMatch(text, /Manufacturer|Pack size/);
  assert.match(text, /src="\/images\/abc\.jpg"/);
  assert.equal((await fetch(`${base}/images/abc.jpg`)).status, 200);
  assert.equal((await fetch(`${base}/images/abc.webp`)).headers.get("content-type"), "image/webp");

  detail = { ...detail, manufacturer: { id: 1, name: "Beximco" } };
  assert.match(await (await fetch(`${base}/products/napa-500`)).text(), /<dt>Manufacturer<\/dt><dd>Beximco<\/dd>/);
});

test("on an API error the page shows our own fields and says details are unavailable", async () => {
  failing = true;
  const res = await fetch(`${base}/products/napa-500`);
  failing = false;
  const text = await res.text();
  assert.equal(res.status, 200);
  assert.match(text, /Medicine details are unavailable/);
  assert.match(text, /12 BDT/);
  assert.equal((await fetch(`${base}/products/nope`)).status, 404);
});
