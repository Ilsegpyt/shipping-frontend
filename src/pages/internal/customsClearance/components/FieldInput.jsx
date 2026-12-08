import C from "../lib/core.js";
import OptionSelect from "./OptionSelect.jsx";

/** One editable field while its row is in Edit mode (keys never save or cancel: only the Save / Cancel buttons do). */
export default function FieldInput({ k, f, value, pod, onChange }) {
  const v = value ?? "";
  if (C.dropdownKeys.includes(f.key))
    return <OptionSelect k={k} fieldKey={f.key} value={String(v)} context={f.key === "terminal" ? { pod } : undefined} onChange={onChange} />;
  if (f.type === "note")
    return <textarea rows={2} maxLength={2000} dir="auto" value={v} onChange={(e) => onChange(e.target.value)} />;
  return (
    <input
      type={f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : "text"}
      inputMode={f.type === "number" ? "numeric" : undefined}
      maxLength={f.type === "number" ? 5 : 500}
      dir="auto"
      value={v}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
