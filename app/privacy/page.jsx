import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Privacy Policy | MoveUrBull" };

export default function PrivacyPolicy() {
  return (
    <LegalPage title="Privacy Policy" updated="November 2026">
      <h2>What We Collect</h2>
      <p>
        When you book a move or contact us, we collect the information you provide directly — name, phone number,
        email address, moving date and locations, and crew/duration preferences. Payment is processed securely by
        Stripe; we do not store your full card details on our own servers.
      </p>

      <h2>How We Use It</h2>
      <ul>
        <li>To schedule and staff your move with an available crew.</li>
        <li>To contact you about your booking (confirmations, crew arrival updates, changes).</li>
        <li>To process payment for completed jobs.</li>
        <li>To respond to questions sent through our contact channels.</li>
      </ul>

      <h2>Sharing</h2>
      <p>
        We do not sell your personal information. It is shared only with the service providers that make booking
        and payment work (such as our payment processor and scheduling/database infrastructure) and with our own
        crew members as needed to complete your move.
      </p>

      <h2>Your Choices</h2>
      <p>
        You can ask us to update or delete your information at any time by emailing{" "}
        <a href="mailto:Moveurbull@gmail.com">Moveurbull@gmail.com</a>.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about this policy can be sent to <a href="mailto:Moveurbull@gmail.com">Moveurbull@gmail.com</a> or{" "}
        <a href="tel:+18136080788">(813) 608-0788</a>.
      </p>
    </LegalPage>
  );
}
