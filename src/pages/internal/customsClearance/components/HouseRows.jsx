import C from "../lib/core.js";
import { TRACK_CLASS, fieldColor, fieldWidth } from "../lib/format.js";
import { HOUSE_EDIT_KEYS, HOUSE_FIELD_KEYS } from "../lib/shipmentTypes.js";
import { useApp } from "../appContext.js";
import FieldInput from "./FieldInput.jsx";

/**
 * One per-house cell of a Consolidation. While the shipment is in Edit mode the house fields are edited here and
 * saved with it: house 1 (index 0) is the draft's own fields, the others are draft.houses.
 */
export function HouseCell({ scope, k, r, f, index, numbered, draft, onPatch, onMerge }) {
  const { fmt, setUpdatesCtx } = useApp();
  const { t, display } = fmt;
  const saved = r.houses[index];
  const house = !draft ? saved : index === 0 ? draft : draft.houses[index - 1];
  const patch = (change) =>
    onPatch(index === 0 ? change : { houses: draft.houses.map((h, n) => (n === index - 1 ? { ...h, ...change } : h)) });

  const disabled = f.key === "inspectionDate" && !C.allowsInspection(house.track);
  const locked = !HOUSE_EDIT_KEYS.includes(f.key) && f.key !== "latestUpdate";
  const editable = !!draft && !locked && !disabled && f.key !== "latestUpdate";
  const text = disabled ? "—" : display(house[f.key], f);
  const name = t(`House ${index + 1}`, `هاوس ${index + 1}`);

  return (
    <td
      data-field={f.key}
      className={["house-cell", TRACK_CLASS[C.clean(house.track).toLowerCase()]].filter(Boolean).join(" ")}
      style={{ "--gc": fieldColor(f), "--w": fieldWidth(f) + "px" }}
    >
      <div
        className={"cbox grp-g" + (f.group + 1) + (disabled ? " cell-disabled" : locked ? " cell-locked" : "") + (editable ? " editing" : "")}
        title={editable ? name : name + ": " + text}
      >
        {numbered && <b className="house-no" aria-label={name}>{fmt.fmtN(index + 1)}</b>}
        {f.key === "latestUpdate" ? (
          <button className="updbtn" onClick={() => setUpdatesCtx({ scope, id: r.id, houseId: saved.id, houseNumber: index + 1 })}>
            <div>
              <span className="updtextcell" dir="auto">{saved.latestUpdate || t("No updates yet", "لا توجد تحديثات")}</span>
            </div>
          </button>
        ) : editable ? (
          <div className="cell-editor">
            <FieldInput
              k={k}
              f={f}
              value={house[f.key]}
              // A track without inspection clears the inspection date, as on the shipment row.
              onChange={(v) => patch(f.key === "track" && !C.allowsInspection(v) ? { track: v, inspectionDate: "" } : { [f.key]: v })}
            />
          </div>
        ) : (
          <span className={f.key === "currentStage" ? "house-stage" : "truncate"} dir="auto">{text}</span>
        )}
        {onMerge && (
          <button type="button" className="merge-toggle client-merge" onClick={onMerge}>{t("Merge", "دمج")}</button>
        )}
      </div>
    </td>
  );
}

/** The client of every house when it is the same one: shown once over all the house rows. Display only. */
export function MergedClientCell({ r, f, onUnmerge }) {
  const { t, display } = useApp().fmt;
  const text = display(r.houses[0].clientId, f);

  return (
    <td data-field={f.key} rowSpan={r.houses.length} style={{ "--gc": fieldColor(f), "--w": fieldWidth(f) + "px" }}>
      <div className={"cbox cell-locked client-merged grp-g" + (f.group + 1)} title={text}>
        <span dir="auto">{text}</span>
        <button type="button" className="merge-toggle" onClick={onUnmerge}>{t("Unmerge", "فك الدمج")}</button>
      </div>
    </td>
  );
}

/** Rows of house 2 and up. House 1 is on the shipment row, whose shipment-level cells are merged over all these rows. */
export default function HouseRows({ scope, k, r, fs, numberField, draft, onPatch }) {
  const fields = fs.filter((f) => HOUSE_FIELD_KEYS.includes(f.key));
  return r.houses.slice(1).map((saved, i) => (
    <tr key={saved.id} className={"house-row" + (draft ? " row-editing" : "") + (i === r.houses.length - 2 ? " house-last" : "")}>
      {fields.map((f) => (
        <HouseCell key={f.key} scope={scope} k={k} r={r} f={f} index={i + 1} numbered={f === numberField} draft={draft} onPatch={onPatch} />
      ))}
    </tr>
  ));
}
