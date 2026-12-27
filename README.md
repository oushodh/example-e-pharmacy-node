# Oushodh starter: e-pharmacy product catalogue (Node.js)

A small shop on Node.js, without a framework, that keeps your own price and stock and reads the medicine details from
the Oushodh API when a product page opens.

## Start in 3 steps

You need Node 22.18 or newer and pnpm. Node 22 prints a warning about its built-in SQLite; Node 24 does not.

1. Get the code. This also installs the packages and makes your `.env` file.

   ```sh
   git clone https://github.com/oushodh/example-e-pharmacy-node.git
   cd example-e-pharmacy-node
   pnpm bootstrap
   ```

2. Get a free key at https://app.oushodh.dev/keys and put it in `.env`, after `OUSHODH_API_KEY=`.

3. Start the shop, then open http://localhost:3000.

   ```sh
   pnpm start
   ```

The first start adds four products. Without a key the shop still starts, and its pages say what to do.

## What you get

| Route | What it does |
|---|---|
| `GET /` | Your products, from your own table. |
| `GET /add` | A form with a search box that picks the medicine. |
| `POST /products` | Saves the medicine `uuid` with your SKU, name, price, stock and prescription rule. |
| `GET /products/:sku` | Your price and stock, then the medicine details, read again each time the page opens. |
| `GET /search?q=napa` | Search for the box: 3 letters or more, 10 rows at most. |
| `GET /images/:file` | Passes a medicine picture on to the browser. |

## How it works

- **The SDK makes the calls.** The app uses `@oushodh/sdk` (https://oushodh.dev/docs/sdks), with one client in
  `src/client.ts`.
- **The key stays on the server.** The SDK reads `OUSHODH_API_KEY`. The browser talks to this server only, for pictures
  too.
- **IDs are saved, answers are not.** The `products` table holds `oushodh_uuid` beside your own data. When two records
  were merged, the API answers with another `uuid`, and the shop saves that one. `needs_prescription` is your own rule:
  the API has no such field.
- **Details are read live.** A field that is `null` is left out. Each MRP has its source beside it.
- **Errors.** When the API cannot answer, the page shows your own fields. The log has the status, the error code and the
  `X-Request-Id`.
- **A page does not wait long.** The SDK tries again after a `5xx`, a network error or a `429 rate_limited`, and waits the
  whole `Retry-After`, which can be a minute. A person is waiting for the page, so this app sets `timeout: 8_000` and
  `maxRetries: 1`, and gives up at once when `Retry-After` is more than 5 seconds. A used-up month or day is never tried
  again.
- **Every value is escaped** before it goes into HTML, and a form that another site sends is refused.

## Where to change things

| I want to… | File |
|---|---|
| Change the timeout, the retries or the log | `src/client.ts` |
| Add a route, or change what a search row holds | `src/server.ts` |
| Add a column, or use another database | `src/db.ts` |
| Change what the form checks | `src/form.ts` |
| Change a page | `src/html.ts` |
| Change the search box | `public/medicine-search.js` |
| Change the colours and the layout | `public/style.css` |

## Tests

```sh
pnpm test        # no network and no key: a fake stands in for the API
pnpm typecheck
```

## Put it online

Set these variables on the server:

| Variable | Meaning |
|---|---|
| `OUSHODH_API_KEY` | Required. Use the key of a production app for live traffic. |
| `DB_PATH` | The SQLite file, on a disk that is kept when the app restarts. Default `shop.sqlite` in this folder. |
| `PORT` | Optional. Default `3000`. |
| `OUSHODH_BASE_URL` | Optional. Defaults to `https://api.oushodh.dev`. |

Then run:

```sh
pnpm install --frozen-lockfile --prod
pnpm start
```

Three things to do first:

- This starter has no sign-in. Put your own in front of `/add` and `POST /products`, or anyone can add a product.
- `/search` spends your requests. Limit how often one visitor can call it.
- Serve it over HTTPS, through a proxy that passes the `Host` header on: the form check compares it with `Origin`.

## Limits

- How many requests a plan has: https://oushodh.dev/docs/rate-limits
- What you may store: https://oushodh.dev/docs/what-you-may-store

## Links

- This example: https://oushodh.dev/docs/integration/e-pharmacy
- Integration guide: https://oushodh.dev/docs/integration
- The SDK: https://oushodh.dev/docs/sdks
- Error codes: https://oushodh.dev/docs/errors
- Terms of use: https://oushodh.dev/terms-of-use

Not medical advice: the data describes medicines.
