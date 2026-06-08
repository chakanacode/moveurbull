import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const PLACE_ID = process.env.GOOGLE_PLACE_ID;
const API_KEY = process.env.GOOGLE_PLACES_API_KEY;

export async function GET() {
  try {
    const googleUrl = `https://places.googleapis.com/v1/places/${PLACE_ID}`;
    
    const response = await fetch(googleUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': API_KEY,
        // Added publishTime here so Google actually sends the date
        'X-Goog-FieldMask': 'reviews.publishTime,reviews.text,reviews.rating,reviews.authorAttribution,reviews.name'
      }
    });

    const data = await response.json();

    if (!data.reviews || data.reviews.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: "No reviews found. Double check your Place ID and API Key permissions." 
      });
    }

    const reviewsToSync = data.reviews
      .filter(rev => rev.rating === 5)
      .map(rev => ({
        google_review_id: rev.name, 
        author_name: rev.authorAttribution?.displayName || "Happy Customer",
        rating: rev.rating,
        text: rev.text?.text || "",
        review_date: rev.publishTime, // This matches the new column we discussed
      })); // Added missing }); here

    const { error } = await supabase
      .from('reviews')
      .upsert(reviewsToSync, { onConflict: 'google_review_id' });

    if (error) throw error;

    return NextResponse.json({ 
      success: true, 
      count: reviewsToSync.length,
      message: "Reviews synced successfully!" 
    });

  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}