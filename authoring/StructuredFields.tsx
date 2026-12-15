import { useState } from "react";
import type { LessonTable } from "../src/package-model";
import { slugify } from "./draft";

// Do not reformat the string under the cursor. Parsed changes still reach
// autosave on every keystroke, even before the field loses focus.
export function EditableText({ label, value, rows, hint, onChange }: {
  label: string; value: string; rows?: number; hint?: string; onChange: (text: string) => void;
}) {
  const [raw, setRaw] = useState<string>();
  const attrs = {
    value: raw ?? value,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setRaw(event.target.value);
      onChange(event.target.value);
    },
    onBlur: () => setRaw(undefined),
  };
  return <label className={rows ? "field field-wide" : "field"}><span>{label}</span>
    {rows ? <textarea rows={rows} {...attrs} /> : <input {...attrs} />}
    {hint && <small>{hint}</small>}
  </label>;
}

export function StableId({ id, label, value, hint, unavailable, onCommit }: {
  id: string; label: string; value: string; hint: string; unavailable?: string[]; onCommit: (next: string) => void;
}) {
  const [raw, setRaw] = useState<string>();
  const [error, setError] = useState("");
  return <label className="field"><span>{label}</span>
    <input id={id} value={raw ?? value} onChange={e => setRaw(e.target.value)}
      onKeyDown={e => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setRaw(undefined);
      }}
      onBlur={e => {
        const next = slugify(e.currentTarget.value);
        setRaw(undefined);
        if (!next || (next !== value && unavailable?.includes(next))) {
          setError("Choose a unique id. The previous id was kept.");
          return;
        }
        setError("");
        if (next !== value) onCommit(next);
      }} />
    <small>{hint}</small>
    {error && <small role="alert">{error}</small>}
  </label>;
}

export function TableFields({ table, onChange }: {table?: LessonTable; onChange: (value?: LessonTable) => void}) {
  if (!table) return <button type="button" className="secondary" onClick={() => onChange({head: ["", ""], rows: [["", ""]]})}>Add table</button>;
  const update = (changes: Partial<LessonTable>) => onChange({ ...table, ...changes });
  return <div className="format-fields">
    <EditableText label="Table caption (optional)" value={table.caption ?? ""} onChange={caption => update({ caption })} />
    <EditableText label="Table headings separated by |" value={table.head.join(" | ")}
      onChange={text => update({head: text.split("|").map(cell => cell.trim())})} />
    <EditableText label="Table rows — one row per line, cells separated by |" rows={4}
      value={table.rows.map(row => row.join(" | ")).join("\n")}
      hint="Example: Decision | Evidence | Owner. Use the same number of cells as headings."
      onChange={text => update({rows: text.split("\n").filter(line => line.trim()).map(row => row.split("|").map(cell => cell.trim()))})} />
    <button type="button" className="text-danger" onClick={() => { if (window.confirm("Remove this table and all its rows?")) onChange(); }}>Remove table</button>
  </div>;
}
