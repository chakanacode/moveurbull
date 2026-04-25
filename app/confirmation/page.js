"use client";

import { useSearchParams } from "next/navigation";
import Image from "next/image";

export default function Confirmation() {
  const params = useSearchParams();

  const address = params.get("address");
  const date = params.get("date");
  const time = params.get("time");
  const price = params.get("price");

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F7F7F7",
      display: "flex",
      justifyContent: "center",
      alignItems: "center"
    }}>
      <div style={{
        background: "white",
        padding: 30,
        borderRadius: 16,
        maxWidth: 500,
        width: "100%",
        boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
        textAlign: "center"
      }}>

        <Image src="/logo.png" width={100} height={100} alt="logo" />

        <h1 style={{ color: "#0F3D2E" }}>
          Booking Confirmed 🎉
        </h1>

        <p style={{ marginBottom: 20 }}>
          Your movers are being scheduled.
        </p>

        <div style={{ textAlign: "left", marginTop: 20 }}>
          <p><strong>Address:</strong> {address}</p>
          <p><strong>Date:</strong> {date}</p>
          <p><strong>Time:</strong> {time}</p>
          <p><strong>Total:</strong> ${price}</p>
        </div>

      </div>
    </div>
  );
}