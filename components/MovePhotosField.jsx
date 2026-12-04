"use client";
// "Describe your move" + photo picker for the booking form. Files stay in
// the browser until the booking is confirmed (BookingForm uploads them).
import { useEffect, useMemo, useRef } from "react";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, PHOTO_TYPES, MAX_DESCRIPTION } from "@/lib/movePhotos";

// Palette matches the booking form (BookingForm.module.css).
const C = { green: "#163b32", muted: "#5a6e66", gold: "#d5aa4c", field: "rgba(213, 170, 76, 0.65)", cream: "#f6f3e9", forest: "#104b3d" };

export default function MovePhotosField({ notes, onNotesChange, files, onFilesChange, disabled }) {
  const inputRef = useRef(null);
  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    const rejected = [];
    const ok = [];
    for (const f of incoming) {
      if (!PHOTO_TYPES[f.type]) rejected.push(`${f.name} isn't a JPG, PNG, WEBP or HEIC image`);
      else if (f.size > MAX_PHOTO_BYTES) rejected.push(`${f.name} is over 10 MB`);
      else ok.push(f);
    }
    const next = [...files, ...ok].slice(0, MAX_PHOTOS);
    if (files.length + ok.length > MAX_PHOTOS) rejected.push(`only ${MAX_PHOTOS} photos can be added`);
    if (rejected.length) alert(`Some photos weren't added: ${rejected.join("; ")}.`);
    onFilesChange(next);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div style={s.wrap}>
      <label htmlFor="move-description" style={s.label}>Describe your move <span style={s.optional}>(optional)</span></label>
      <textarea
        id="move-description"
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        maxLength={MAX_DESCRIPTION}
        rows={3}
        disabled={disabled}
        placeholder="What are we moving? Bedrooms, large items (couch, dresser, TV, piano), stairs or elevators, fragile items, parking/access notes…"
        style={s.textarea}
      />

      <div style={s.photoHead}>
        <span style={s.label}>Photos of your items <span style={s.optional}>(optional, up to {MAX_PHOTOS})</span></span>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={disabled || files.length >= MAX_PHOTOS} style={s.addBtn}>
          + Add photos
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          hidden
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {previews.length > 0 ? (
        <ul style={s.grid}>
          {previews.map((p, i) => (
            <li key={p.url} style={s.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Photo ${i + 1}`} style={s.img} />
              <button
                type="button"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => onFilesChange(files.filter((_, k) => k !== i))}
                disabled={disabled}
                style={s.remove}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p style={s.hint}>Photos of furniture and belongings help us send the right crew. JPG, PNG or HEIC, up to 10 MB each.</p>
      )}
    </div>
  );
}

const s = {
  wrap: { gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 8 },
  label: { fontWeight: 800, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted },
  optional: { fontWeight: 600, opacity: 0.6 },
  textarea: {
    width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: `1.5px solid ${C.field}`,
    background: "#fff", color: C.green, fontWeight: 500, fontSize: 15, lineHeight: 1.5, resize: "vertical", fontFamily: "inherit",
  },
  photoHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 6, flexWrap: "wrap" },
  addBtn: {
    padding: "10px 16px", borderRadius: 10, border: `1.5px solid ${C.gold}`, background: C.forest, color: C.cream,
    fontWeight: 800, fontSize: 14, cursor: "pointer",
  },
  grid: { listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10 },
  thumb: { position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", border: `1.5px solid ${C.field}`, background: "#fff" },
  img: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  remove: {
    position: "absolute", top: 4, right: 4, width: 26, height: 26, borderRadius: "50%", border: "none",
    background: "rgba(18,38,29,0.85)", color: "#fff", fontSize: 18, lineHeight: "26px", cursor: "pointer", padding: 0,
  },
  hint: { margin: 0, fontSize: 13, color: C.muted },
};
