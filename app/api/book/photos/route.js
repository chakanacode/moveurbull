import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { PHOTO_BUCKET, MAX_PHOTOS, MAX_PHOTO_BYTES, PHOTO_TYPES } from "@/lib/movePhotos";

// Issues one-time signed upload URLs for a booking's photos. The browser
// uploads each file straight to the private "move-photos" bucket with its
// token, then sends the returned paths along with the booking (/api/book).
// The bucket itself also enforces the 10 MB / image-only limits.
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const files = Array.isArray(body?.files) ? body.files : [];
  if (files.length === 0) return Response.json({ error: "No photos to upload." }, { status: 400 });
  if (files.length > MAX_PHOTOS) {
    return Response.json({ error: `You can upload up to ${MAX_PHOTOS} photos.` }, { status: 400 });
  }
  for (const f of files) {
    if (!PHOTO_TYPES[f?.type]) {
      return Response.json({ error: "Photos must be JPG, PNG, WEBP or HEIC images." }, { status: 400 });
    }
    if (!(Number(f.size) > 0) || Number(f.size) > MAX_PHOTO_BYTES) {
      return Response.json({ error: "Each photo must be 10 MB or smaller." }, { status: 400 });
    }
  }

  const batch = randomUUID();
  const uploads = [];
  for (let i = 0; i < files.length; i++) {
    const path = `pending/${batch}/${i + 1}.${PHOTO_TYPES[files[i].type]}`;
    const { data, error } = await supabaseAdmin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
    if (error || !data?.token) {
      console.error("PHOTO UPLOAD URL ERROR:", error);
      const missing = /not found/i.test(error?.message || "");
      return Response.json(
        { error: missing ? "Photo uploads aren't set up yet. You can still book without photos." : "Couldn't prepare the photo upload. Please try again." },
        { status: 500 }
      );
    }
    uploads.push({ path, token: data.token });
  }

  return Response.json({ uploads });
}
