import C from "../lib/core.js";
import { reportExportFields } from "../lib/format.js";
import { houseViews, isHouseField } from "../lib/houseRows.js";
import { withTypeFields } from "../lib/shipmentTypes.js";
import { copyText } from "../lib/exporters.js";
import { CopyFallbackDialog } from "./dialogs/TableDialogs.jsx";

/** Tab-separated selection with report headers (pastes cleanly into Excel). */
export function clipboardText(app, scope) {
  const { tables, selections, scopeKind, fmt } = app;
  return rowsClipboardText(fmt, scopeKind(scope), tables[scope].items.filter((r) => selections[scope].has(r.id)));
}

/** Same text for any list of rows of one report (the details drawer copies a single shipment). */
export function rowsClipboardText(fmt, k, rows) {
  const fs = withTypeFields(k, reportExportFields(k));
  const clean = (v) => String(v).replace(/[\t\r\n]+/g, " ");
  const cell = (r, f) => (f.key === "containerType" ? C.containerParts(r).join(" | ") : C.value(r, f.key));
  // One line per house; the shipment's own fields are on the first line only, so quantities are not repeated.
  const lines = rows.flatMap((r) =>
    houseViews(r).map((view, i) => fs.map((f) => (i && !isHouseField(f.key) ? "" : clean(fmt.display(cell(view, f), f)))).join("\t")),
  );
  return [fs.map((f) => fmt.label(f)).join("\t"), ...lines].join("\n");
}

export async function copySelected(app, scope) {
  if (!app.selections[scope].size) return;
  const text = clipboardText(app, scope);
  try {
    await copyText(text);
    app.toast(app.fmt.t("Copied with column headers.", "تم النسخ بعناوين الأعمدة."));
  } catch {
    app.openDialog(<CopyFallbackDialog text={text} />);
  }
}
