import { createServer, type Server, type ServerResponse } from "node:http";
import type { MedicineDetail } from "@oushodh/sdk";
import type { Api } from "./client.ts";
import { addProduct, type Db, findProduct, listProducts, type Product, saveUuid } from "./db.ts";
import { EMPTY, readForm } from "./form.ts";
import { addPage, listPage, page, productPage } from "./html.ts";
import { FILES, pictureFile, pictureType, readBody, sameSite, send, sendHtml, sendJson } from "./http.ts";

/** api is null when there is no key. */
export function createApp(db: Db, api: Api | null, log: (line: string) => void = console.error): Server {
  const show = (res: ServerResponse, status: number, title: string, body: string) =>
    sendHtml(res, status, page(title, body, api !== null));

  /** Reads the medicine again each time. Null when the API cannot answer: the page then shows our own fields. */
  async function readDetails(p: Product): Promise<MedicineDetail | null> {
    if (!api) return null;
    try {
      const medicine = await api.getMedicine(p.oushodh_uuid);
      // Two records were merged: the old uuid still works, but the returned one is the one to keep.
      if (medicine.uuid !== p.oushodh_uuid) saveUuid(db, p.sku, medicine.uuid);
      return medicine;
    } catch (error) {
      log(`details for ${p.sku} unavailable: ${error}`);
      return null;
    }
  }

  async function search(q: string, res: ServerResponse) {
    if (q.length < 3 || q.length > 100) return sendJson(res, 400, { error: "Type 3 to 100 letters." });
    if (!api) return sendJson(res, 503, { error: "Search needs an API key. Set OUSHODH_API_KEY in .env, then start again." });
    try {
      const { items } = await api.search(q, { limit: 10 });
      return sendJson(res, 200, {
        items: items.map((m) => ({
          uuid: m.uuid,
          product_name: m.product_name,
          generic_name: m.generic_name,
          manufacturer: m.manufacturer?.name ?? null,
        })),
      });
    } catch (error) {
      log(`search failed: ${error}`);
      return sendJson(res, 502, { error: "Search is not available right now. Try again in a minute." });
    }
  }

  async function picture(file: string, res: ServerResponse) {
    const type = pictureType(file);
    if (!type || !api) return show(res, 404, "No picture", "");
    try {
      return send(res, 200, type, await api.getImage(file));
    } catch (error) {
      log(`picture ${file} unavailable: ${error}`);
      return show(res, 404, "No picture", "");
    }
  }

  function save(body: string, res: ServerResponse) {
    const { values, errors, product } = readForm(new URLSearchParams(body));
    if (product && !addProduct(db, product)) errors.sku = "Another product has this SKU.";
    if (!product || errors.sku) return show(res, 422, "Add a product", addPage(values, errors));
    res.writeHead(303, { location: `/products/${product.sku}` });
    return res.end();
  }

  return createServer(async (req, res) => {
    try {
      const { pathname, searchParams } = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "POST" && pathname === "/products") {
        if (!sameSite(req)) return show(res, 403, "This form came from another site", "");
        return save(await readBody(req), res);
      }
      if (req.method !== "GET") return show(res, 405, "Method not allowed", "");

      const file = FILES[pathname];
      if (file) return send(res, 200, file.type, file.body);
      if (pathname === "/") return show(res, 200, "Shop", listPage(listProducts(db)));
      if (pathname === "/add") return show(res, 200, "Add a product", addPage(EMPTY, {}));
      if (pathname === "/search") return await search((searchParams.get("q") ?? "").trim(), res);
      if (pathname.startsWith("/images/")) return await picture(pathname.slice("/images/".length), res);

      const product = pathname.startsWith("/products/") && findProduct(db, decodeURIComponent(pathname.slice("/products/".length)));
      if (!product) return show(res, 404, "Page not found", "");
      const medicine = await readDetails(product);
      return show(res, 200, product.label, productPage(product, medicine, pictureFile(medicine?.product_image)));
    } catch (error) {
      log(`request failed: ${error}`);
      return show(res, 400, "This request could not be read", "");
    }
  });
}
