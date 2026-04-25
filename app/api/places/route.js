export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const input = searchParams.get("input");

  console.log("API HIT:", input);

  if (!input) {
    return Response.json({ predictions: [] });
  }

  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(input)}&types=address&key=${process.env.NEXT_PUBLIC_GOOGLE_API_KEY}`
    );

    const data = await res.json();

    console.log("GOOGLE RESPONSE:", data);

    return Response.json(data);

  } catch (err) {
    console.error("PLACES ERROR:", err);
    return Response.json({ predictions: [] });
  }
}