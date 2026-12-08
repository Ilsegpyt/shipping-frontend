// Reading a multi-house Ocean Import shipment house by house (archives, Excel, email, copy, dashboard).
// Every other shipment behaves as a single row with its own fields.
import C from "./core.js";
import { HOUSE_FIELD_KEYS, hasHouses } from "./shipmentTypes.js";

export const isHouseField = (key) => HOUSE_FIELD_KEYS.includes(key);

/** The shipment once per house, each with that house's own fields; [row] when it has a single house. */
export const houseViews = (row) =>
  hasHouses(row) ? row.houses.map((h) => ({ ...row, ...Object.fromEntries(HOUSE_FIELD_KEYS.map((key) => [key, h[key]])) })) : [row];

/** The different values of one field across the houses; blank counts as a value. Shipment-level fields have one. */
export function houseValues(row, key) {
  if (!isHouseField(key) || !hasHouses(row)) return [C.value(row, key)];
  return [...new Map(row.houses.map((h) => [C.id(h[key]), h[key]])).values()];
}

/** Names of every client on the shipment, e.g. "Client A, Client B". */
export const clientNamesOf = (row, fmt) => houseValues(row, "clientId").map(fmt.clientName).filter(Boolean).join(", ");
