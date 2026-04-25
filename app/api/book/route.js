import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

const resend = new Resend(process.env.RESEND_API_KEY);

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(req) {
  console.log("BOOK API HIT");

  const body = await req.json();

  const {
    first_name,
    last_name,
    phone,
    email,
    address,
    second_address,
    date,
    time,
    description,
    movers_needed,
    hours
  } = body;

  const CUSTOMER_RATE = 55;
  const MOVER_RATE = 20;

  const total = movers_needed * hours * CUSTOMER_RATE;

  try {
    const { data, error } = await supabase
      .from("jobs")
      .insert([
        {
          first_name,
          last_name,
          phone,
          email,
          address,
          second_address,
          date,
          time,
          notes : description,
          movers_needed,
          movers_assigned: 0, // ✅ REQUIRED
          hours,
          customer_price_per_hour: CUSTOMER_RATE,
          mover_pay_per_hour: MOVER_RATE,
          status: "available" // ✅ REQUIRED
        }
      ])
      .select();

    if (error) {
      console.error("DB ERROR:", error);
      return Response.json({ success: false, error: error.message });
    }

    console.log("SAVED TO DB:", data);

    await resend.emails.send({
      from: "onboarding@resend.dev",
      to: email,
      subject: "MoveUrbull Booking Confirmed",
      html: `
        <h2>Booking Confirmed</h2>
        <p>Hey ${first_name},</p>
        <p>Your move has been scheduled.</p>

        <p><strong>Address:</strong> ${address}</p>
        <p><strong>Date:</strong> ${date}</p>
        <p><strong>Time:</strong> ${time}</p>
        <p><strong>Movers:</strong> ${movers_needed}</p>
        <p><strong>Hours:</strong> ${hours}</p>
        <p><strong>Total:</strong> $${total}</p>
      `
    });

    return Response.json({ success: true });

  } catch (err) {
    console.error("SERVER ERROR:", err);
    return Response.json({ success: false }, { status: 500 });
  }
}