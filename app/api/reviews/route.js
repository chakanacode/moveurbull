export async function GET() {
  const PLACE_ID = "0x697e240a6fa662d5:0x3667e3c739a3fddc";
  const API_KEY = process.env.GOOGLE_API_KEY;

  const url = `https://maps.googleapis.com/maps/api/place/details/json?cid=${PLACE_ID}&fields=reviews&key=${API_KEY}`;

  const res = await fetch(url);
  const data = await res.json();

  return Response.json(data.result?.reviews || []);
}