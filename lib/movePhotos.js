// Shared rules for customer move photos (booking form + API routes).
export const PHOTO_BUCKET = "move-photos";
export const MAX_PHOTOS = 8;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DESCRIPTION = 4000;

export const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

// Paths look like "pending/<uuid>/<n>.<ext>" — anything else is rejected.
export const PHOTO_PATH_RE = /^pending\/[0-9a-f-]{36}\/\d{1,2}\.(jpg|png|webp|heic|heif)$/;
