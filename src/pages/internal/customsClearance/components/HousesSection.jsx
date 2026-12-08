import { History } from "lucide-react";
import C from "../lib/core.js";
import { isHouseField } from "../lib/houseRows.js";
import { hasHouses, withTypeFields } from "../lib/shipmentTypes.js";
import { useApp } from "../appContext.js";

/** Houses badge next to the client of a multi-house shipment in the archive tables. */
export function HousesBadge({ row }) {
  const { fmt } = useApp();
  if (!hasHouses(row)) return null;
  return (
    <span className="self-start mt-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
      {fmt.fmtN(row.houses.length)} {fmt.t("houses", "هاوس")}
    </span>
  );
}

/**
 * One block per house of a multi-house shipment, inside a details drawer. `Card` is the drawer's own card.
 * withUpdates adds a button that opens the house's updates history.
 */
export function HouseBlocks({ row, Card, grid, withUpdates = false }) {
  const { fmt, setUpdatesCtx } = useApp();
  const { t, label, display } = fmt;
  const fields = withTypeFields(row.reportType, C.reportFields(row.reportType)).filter((f) => isHouseField(f.key));
  return row.houses.map((h) => (
    <div key={h.id} className="rounded-2xl border border-slate-200 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-sky-800">{t(`House ${h.ordinal}`, `هاوس ${h.ordinal}`)}</div>
        {withUpdates && (
          <button
            type="button"
            onClick={() => setUpdatesCtx({ id: row.id, houseId: h.id, houseNumber: h.ordinal, row })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-semibold cursor-pointer transition"
          >
            <History size={12} className="text-sky-600" />
            <span>{t("Updates log", "سجل التحديثات")}</span>
          </button>
        )}
      </div>
      <div className={grid}>
        {fields.map((f) => (
          <Card key={f.key} label={label(f)} wide={f.type === "note" || f.key === "currentStage"}>
            {display(h[f.key], f)}
          </Card>
        ))}
      </div>
    </div>
  ));
}
