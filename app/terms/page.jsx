import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Terms of Service | MoveUrBull" };

export default function TermsOfService() {
  return (
    <LegalPage title="Terms of Service" updated="November 2026">
      <h2>Our Service</h2>
      <p>
        MoveUrBull provides labor-only moving help — loading and unloading by our crew. We do not provide, drive, or
        rent moving trucks, vans, or containers; you are responsible for arranging your own vehicle for the move.
      </p>

      <h2>Pricing &amp; Billing</h2>
      <p>
        Our rate is $55 per mover, per hour, with a 2-hour minimum per booking. Billing is based on the actual
        recorded job duration, rounded up to the nearest 15 minutes. The crew size and duration you select when
        booking reserve your spot; your final charge reflects the time actually worked.
      </p>

      <h2>Cancellations &amp; Changes</h2>
      <p>
        Please give us as much notice as possible if you need to cancel or reschedule, so we can adjust crew
        scheduling. Contact us by phone or email to make changes to an existing booking.
      </p>

      <h2>Liability</h2>
      <p>
        Our crew takes care when handling your belongings. Customers are responsible for properly packing fragile
        or valuable items. Please let us know in advance about any item that needs special handling.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms can be sent to <a href="mailto:Moveurbull@gmail.com">Moveurbull@gmail.com</a> or{" "}
        <a href="tel:+18136080788">(813) 608-0788</a>.
      </p>
    </LegalPage>
  );
}
