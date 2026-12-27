import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import type { Api } from "../src/client.ts";
import { findProduct, openDb, seed } from "../src/db.ts";
import { createApp } from "../src/server.ts";

const NAPA = "01a1ba6f-f4d6-7143-ac84-9376f520eef8";
const ACE = "01a1ba6f-f258-7524-8967-572db5b736fc";
const napa = {
  uuid: NAPA, product_name: "Napa <b>500</b>", generic_name: "Paracetamol", strength: "500 mg", dosage_form: "Tablet",
  manufacturer: null as { id: number; name: string } | null, size: null, unit: null,
  product_image: "http://api.test/v1/images/abc.jpg",
  prices: { currency: "BDT", unit: { amount: 1.2, source: "dgda" }, sizes: [], strip: null, packs: [] },
};

let failing = false;
let detail = napa;
let calls: unknown[] = [];
const answer = <T>(call: unknown, value: T): T => {
  calls.push(call);
  if (failing) throw new Error("down");
  return value;
};
const fake = {
  search: async (q: string, p: unknown) => answer(["search", q, p], { items: [{ ...napa, uuid: NAPA }], total: 1 }),
  getMedicine: async (ref: string) => answer(["getMedicine", ref], detail),
  getImage: async (file: string) => answer(["getImage", file], new Uint8Array([1, 2, 3])),
} as unknown as Api;

const db = openDb(":memory:");
seed(db);
const servers = [createApp(db, fake, () => {}), createApp(db, null, () => {})];
let [base, noKey] = ["", ""];
before(async () => {
  [base, noKey] = (await Promise.all(
    servers.map((s) => new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)))),
  )) as [string, string];
});
after(() => servers.forEach((s) => s.close()));
beforeEach(() => {
  failing = false;
  detail = napa;
  calls = [];
});

const text = async (path: string, from = base) => (await fetch(from + path)).text();

test("the list comes from our own table, with no call to the API", async () => {
  const html = await text("/");
  assert.match(html, /Napa 500 mg, strip/);
  assert.match(html, /Rivotril 0\.5 mg, strip<\/a><span>100\.00 BDT<\/span><span class="quiet">12 in stock, prescription needed/);
  assert.deepEqual(calls, []);
});

test("a product page shows live details and prices with their source, leaves null out, and escapes", async () => {
  const html = await text("/products/napa-500");
  assert.deepEqual(calls, [["getMedicine", NAPA]]);
  assert.match(html, /Napa &lt;b&gt;500&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>500/);
  assert.match(html, /One unit<\/span><span>1\.20 BDT<\/span><span class="quiet">Source: DGDA price list/);
  assert.match(html, /<dt>Generic name<\/dt><dd>Paracetamol<\/dd>/);
  assert.doesNotMatch(html, /<dt>(Manufacturer|Pack)<\/dt>/);
  assert.match(html, /src="\/images\/abc\.jpg"/);

  detail = { ...napa, manufacturer: { id: 1, name: "Beximco" } };
  assert.match(await text("/products/napa-500"), /<dt>Manufacturer<\/dt><dd>Beximco<\/dd>/);
});

test("on an API error the page shows our own fields and says details are not available", async () => {
  failing = true;
  const res = await fetch(`${base}/products/napa-500`);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /Medicine details are not available right now\./);
  assert.match(html, /12\.00 BDT/);
  assert.equal((await fetch(`${base}/products/nope`)).status, 404);
  assert.equal((await fetch(`${base}/products/%E0%A4%A`)).status, 400);
});

test("a merged medicine: the returned uuid is saved", async () => {
  detail = { ...napa, uuid: ACE };
  await text("/products/seclo-20");
  assert.equal(findProduct(db, "seclo-20")!.oushodh_uuid, ACE);
});

test("search asks for 10 rows, answers only what a row shows, and refuses short text", async () => {
  const res = await fetch(`${base}/search?q=nap`);
  assert.deepEqual(await res.json(), {
    items: [{ uuid: NAPA, product_name: "Napa <b>500</b>", generic_name: "Paracetamol", manufacturer: null }],
  });
  assert.deepEqual(calls, [["search", "nap", { limit: 10 }]]);

  assert.equal((await fetch(`${base}/search?q=na`)).status, 400);
  assert.equal(calls.length, 1);

  failing = true;
  assert.equal((await fetch(`${base}/search?q=nap`)).status, 502);
});

test("pictures go through this server, and a bad file name is refused", async () => {
  assert.equal((await fetch(`${base}/images/abc.webp`)).headers.get("content-type"), "image/webp");
  calls = [];
  for (const bad of ["a%2Fb.jpg", "a%20b.jpg", "a.svg", ""]) assert.equal((await fetch(`${base}/images/${bad}`)).status, 404, bad);
  assert.deepEqual(calls, []);
});

test("the form saves a product, and refuses bad fields, a taken SKU and another site", async () => {
  const good = { uuid: NAPA, medicine: "Napa", sku: "new-1", label: "New <i>one</i>", price: "5.50", stock: "3" };
  const post = (values: Record<string, string>, origin = base) =>
    fetch(`${base}/products`, { method: "POST", body: new URLSearchParams(values), headers: { origin }, redirect: "manual" });

  const refused = await post({ ...good, uuid: "x", price: "free" });
  const html = await refused.text();
  assert.equal(refused.status, 422);
  assert.match(html, /Pick a medicine from the list\./);
  assert.match(html, /value="New &lt;i&gt;one&lt;\/i&gt;"/);
  assert.equal((await post(good, "https://elsewhere.test")).status, 403);
  assert.equal(findProduct(db, "new-1"), undefined);

  const saved = await post(good);
  assert.deepEqual([saved.status, saved.headers.get("location")], [303, "/products/new-1"]);
  assert.deepEqual({ ...findProduct(db, "new-1") }, { sku: "new-1", label: "New <i>one</i>", oushodh_uuid: NAPA, price: 5.5, stock: 3, needs_prescription: 0 });
  assert.match(await (await post(good)).text(), /Another product has this SKU\./);
});

test("without a key the app says what to do and still shows our own fields", async () => {
  const html = await text("/products/napa-500", noKey);
  assert.match(html, /Set <code>OUSHODH_API_KEY<\/code> in <code>\.env<\/code>, then start again/);
  assert.match(html, /12\.00 BDT/);
  assert.equal((await fetch(`${noKey}/search?q=napa`)).status, 503);
});
