# Oushodh example: e-pharmacy product catalogue (Node.js)

A small HTTP server that renders HTML. Your own `products` table holds your SKU, price, stock and the medicine
`uuid`. The product page reads the medicine details from the Oushodh API each time it opens. It is an example, not
production software.

## Rules it shows

- **The key stays on the server.** Read from `OUSHODH_API_KEY`. The browser talks to this server only. Even the
  picture goes through `/images/:file` here, so the page never calls the API.
- **Store IDs, not API answers.** `products` keeps `oushodh_uuid` beside your price, stock and your own
  `needs_prescription` flag. The API has no such field, so it is your store's rule. Names, generics and prices from
  the API are shown and forgotten.
- **Read details live.** `GET /products/:sku` calls Get a medicine by `uuid` on every request.
- **No bulk collection.** The list page reads your own table. The medicine list is never paged through.
- **Errors.** If the API fails or times out, the page shows your own fields and says details are unavailable. The
  SDK retries `429 rate_limited` (waiting for `Retry-After`), `5xx` and network errors itself. A used-up daily or
  monthly limit is not retried.
- **Null means left out.** A field that is `null` is not shown. It is never shown as 0.
- **Escaped output.** Every value is escaped before it goes into HTML.

## Setup

Node 22.18 or newer and pnpm. It uses `node:sqlite` (Node 22 prints an experimental warning; Node 24 does not).

```sh
pnpm install
cp .env.example .env     # then put your key after OUSHODH_API_KEY=
```

| Variable | Meaning |
|---|---|
| `OUSHODH_API_KEY` | Your API key (starts with `oush_`). Required. |
| `OUSHODH_BASE_URL` | Optional. Defaults to `https://api.oushodh.dev`. |
| `PORT` | Optional. Default `3000`. |
| `DB_PATH` | Optional. Default `shop.sqlite` in this folder. |

To use a test key, put it in `.env` (git ignores that file) and set `OUSHODH_BASE_URL` if the test API has its own
address.

## Run

```sh
pnpm start
```

Open http://localhost:3000. The first start adds four sample products.

| Route | What it does |
|---|---|
| `GET /` | Lists products from your table. |
| `GET /products/:sku` | The product page: name, generic, strength, dosage form, maker, pack size, listed prices with their source, picture, then your price and stock. |
| `GET /images/:file` | Passes a picture from the API to the browser. |

## Test and check

```sh
pnpm test        # no network: a fake client stands in for the SDK
pnpm typecheck
```

## Links

- Integration guide: https://oushodh.dev/docs/integration
- This example: https://oushodh.dev/docs/integration/e-pharmacy
- Terms of use: https://oushodh.dev/terms-of-use

Not medical advice: the data describes medicines.
