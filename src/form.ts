import type { Product } from "./db.ts";

export type Values = Record<"uuid" | "medicine" | "sku" | "label" | "price" | "stock" | "needs_prescription", string>;
export type Errors = Partial<Record<keyof Values, string>>;

export const EMPTY: Values = { uuid: "", medicine: "", sku: "", label: "", price: "", stock: "", needs_prescription: "" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Checks what the browser sent. The product is null when any field has an error. */
export function readForm(form: URLSearchParams): { values: Values; errors: Errors; product: Product | null } {
  const values = { ...EMPTY };
  for (const name of Object.keys(values) as (keyof Values)[]) values[name] = (form.get(name) ?? "").trim();
  const errors: Errors = {};

  if (!UUID.test(values.uuid)) errors.medicine = "Pick a medicine from the list.";
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(values.sku)) {
    errors.sku = "Use 1 to 40 letters, numbers, dots, dashes or underscores. Start with a letter or a number.";
  }
  if (!values.label || values.label.length > 120) errors.label = "Write a name of 1 to 120 characters.";
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(values.price)) errors.price = "Write a price such as 12 or 12.50.";
  if (!/^\d{1,7}$/.test(values.stock)) errors.stock = "Write a whole number, 0 or more.";

  const product = Object.keys(errors).length
    ? null
    : {
        sku: values.sku,
        label: values.label,
        oushodh_uuid: values.uuid,
        price: Number(values.price),
        stock: Number(values.stock),
        needs_prescription: values.needs_prescription ? 1 : 0,
      };
  return { values, errors, product };
}
