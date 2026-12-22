import { Oushodh } from "@oushodh/sdk";
import type { MedicineDetail } from "@oushodh/sdk";

/** The SDK calls this example makes. Tests pass a fake with the same shape. */
export interface Api {
  getMedicine(ref: string): Promise<MedicineDetail>;
  getImage(file: string): Promise<Uint8Array>;
}

/** The key comes from OUSHODH_API_KEY. The SDK retries 429 rate_limited (with Retry-After), 5xx and network errors itself. */
export function createClient(): Oushodh {
  return new Oushodh({ baseUrl: process.env.OUSHODH_BASE_URL || undefined, maxRetries: 2, timeout: 8_000 });
}
