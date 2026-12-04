"use client";
import { useState } from "react";
import BookingForm from "@/components/BookingForm";
import SuccessScreen from "@/components/SuccessScreen";

export default function BookPage() {
  const [bookingData, setBookingData] = useState(null);

  if (bookingData) {
    return <SuccessScreen data={bookingData} />;
  }

  return <BookingForm onSuccess={setBookingData} />;
}
