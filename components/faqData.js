// Single source of truth for FAQ content — shared by the homepage's FAQ
// accordion (components/FaqAccordion.jsx) and the standalone /more-info
// page, so the two stay in sync instead of drifting apart as two separate
// copies of the same answers.
export const faqs = [
  {
    q: "What does 'Labor-Only' mean?",
    a: "We supply the physical labor, expertise, and moving dollies to load or unload your items. We do NOT provide or drive moving trucks, vans, or pods.",
  },
  {
    q: "What equipment do I need to provide?",
    a: "You provide the rental truck or pod, moving blankets/pads, ratchet straps/rope to secure your load, and tape/boxes.",
  },
  {
    q: "How does billing work?",
    a: "Our rate is $55 per mover per hour with a 2-hour minimum. Timer starts when the full crew arrives and stops when the job is completed. Payment is collected on-site via card/Stripe.",
  },
  {
    q: "What if my move takes longer than estimated?",
    a: "No problem! Your estimated hours reserve your spot, but you are billed based on the exact final time worked.",
  },
  {
    q: "Do you have a cancellation policy?",
    a: "Please give us at least 24 hours notice for cancellations or rescheduling so we can adjust our crew schedule.",
  },
];
