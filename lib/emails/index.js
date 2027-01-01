// MoveUrBull email templates. Each returns { subject, html, text } and is
// sent with sendEmail() from lib/email.js. Shared layout, escaping and
// formatting live in ./shared.js.
export { bookingReceived } from "./bookingReceived.js";
export { adminNewBooking } from "./adminNewBooking.js";
export { bookingApproved } from "./bookingApproved.js";
export { moverAccepted } from "./moverAccepted.js";
export { moverApproved } from "./moverApproved.js";
export { adminRecipients } from "./shared.js";
