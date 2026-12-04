// Where customers can read / leave reviews on each platform.
// Google: the Maps listing link (already used by the "Leave Us a Review"
// button) plus Google's direct write-a-review URL for the same Place ID.
// Thumbtack: the MoveUrBull LLC business profile (override with
// NEXT_PUBLIC_THUMBTACK_URL if it ever changes).
const PLACE_ID = "ChIJRyS0R3_2wogRd0fM6D_O_6o";

export const GOOGLE_REVIEWS_URL = "https://maps.app.goo.gl/e4LzyDw4tCuxwBVi7";
export const GOOGLE_WRITE_REVIEW_URL = `https://search.google.com/local/writereview?placeid=${PLACE_ID}`;
export const THUMBTACK_URL =
  process.env.NEXT_PUBLIC_THUMBTACK_URL ||
  "https://www.thumbtack.com/fl/tampa/shed-moving/moveurbull-llc/service/565549864598487047";
