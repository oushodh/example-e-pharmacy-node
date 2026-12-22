import { createServer, type Server, type ServerResponse } from "node:http";
import type { Api } from "./client.ts";
import type { Db, Product } from "./db.ts";
import { listPage, productPage } from "./html.ts";

const html = (res: ServerResponse, status: number, body: string) => {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
};

export function createApp(db: Db, api: Api, log: (line: string) => void = console.error): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method !== "GET") return html(res, 405, "Method not allowed");

    if (url.pathname === "/") {
      return html(res, 200, listPage(db.prepare("SELECT * FROM products ORDER BY label").all() as unknown as Product[]));
    }

    const m = /^\/products\/([^/]+)$/.exec(url.pathname);
    if (m) {
      const p = db.prepare("SELECT * FROM products WHERE sku = ?").get(decodeURIComponent(m[1]!)) as unknown as Product | undefined;
      if (!p) return html(res, 404, "No such product");

      let detail = null;
      try {
        detail = await api.getMedicine(p.oushodh_uuid);
      } catch (error) {
        log(`details for ${p.sku} unavailable: ${error}`);
      }

      // The picture goes through this server, so the page never talks to the API.
      const image = detail?.product_image;
      // Only a copy Oushodh keeps (a /v1/images/ path) is shown. Other addresses belong to the source and can move.
      const src = image && new URL(image).pathname.startsWith("/v1/images/") ? `/images/${image.slice(image.lastIndexOf("/") + 1)}` : null;
      return html(res, 200, productPage(p, detail, src));
    }

    const img = /^\/images\/([A-Za-z0-9._-]+)$/.exec(url.pathname);
    if (img) {
      try {
        const bytes = await api.getImage(img[1]!);
        const type = img[1]!.endsWith(".png") ? "image/png" : img[1]!.endsWith(".webp") ? "image/webp" : "image/jpeg";
        res.writeHead(200, { "content-type": type });
        return res.end(bytes);
      } catch (error) {
        log(`image ${img[1]} unavailable: ${error}`);
        return html(res, 404, "No image");
      }
    }

    return html(res, 404, "Not found");
  });
}
