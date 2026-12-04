"use client";
// Operator view of a booking's customer photos (signed, 1-hour links).
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function JobPhotos({ jobId, count }) {
  const [photos, setPhotos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!count) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`/api/admin/job-photos?jobId=${encodeURIComponent(jobId)}`, {
        headers: { Authorization: `Bearer ${data?.session?.access_token || ""}` },
      });
      const body = await res.json().catch(() => ({}));
      if (cancelled) return;
      if (!res.ok) setError(body.error || "Couldn't load photos.");
      else setPhotos(body.photos || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [jobId, count]);

  if (!count) return null;
  return (
    <div style={{ marginTop: 4 }}>
      {error && <p style={{ color: "#b0321f", fontSize: 13, margin: 0 }}>{error}</p>}
      {!error && !photos && <p style={{ color: "#777", fontSize: 13, margin: 0 }}>Loading {count} photo{count === 1 ? "" : "s"}…</p>}
      {photos && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10 }}>
          {photos.map((p, i) => (
            <a key={p.path} href={p.url} target="_blank" rel="noopener noreferrer" title="Open full size">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={`Customer photo ${i + 1}`}
                style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, display: "block", border: "1px solid #ddd" }}
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
