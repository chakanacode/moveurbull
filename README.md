This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Email (Resend)

Transactional email is sent through [Resend](https://resend.com) from the verified `moveurbull.com` domain. All sending goes through `lib/email.js`; the templates (shared branding, escaping, plain-text versions) are in `lib/emails/`.

| Email | Sent when | To | Template |
|---|---|---|---|
| Request received | A booking is saved (`app/api/book`) | Customer | `lib/emails/bookingReceived.js` |
| New booking alert | A booking is saved; sent after the response so the customer never waits | `ADMIN_NOTIFY_EMAIL`, reply-to the customer | `lib/emails/adminNewBooking.js` |
| Move approved | Operator approves a booking in `/admin` (`app/api/notify/job-approved`) | Customer | `lib/emails/bookingApproved.js` |
| Mover confirmed | Operator accepts a mover for a job (`app/api/notify/mover-accepted`) | Mover | `lib/emails/moverAccepted.js` |

A failed or unconfigured email never fails a booking. It is logged (`EMAIL FAILED (...)` or `EMAIL NOT SENT (...)`) and the booking response reports `emailSent: false`. The booking emails carry Resend idempotency keys (`booking-received/<ref>`, `admin-new-booking/<ref>`), so a retried send can't deliver twice.

### Environment variables

All are **server-side only**. Never give them a `NEXT_PUBLIC_` prefix, which would expose them to the browser.

| Variable | Required | Value |
|---|---|---|
| `RESEND_API_KEY` | Yes | API key from Resend → API Keys |
| `MAIL_FROM` | Yes | `MoveUrBull <bookings@moveurbull.com>` (must be on the verified domain) |
| `MAIL_REPLY_TO` | Recommended | `moveurbull@gmail.com`: where customer and mover replies go |
| `ADMIN_NOTIFY_EMAIL` | Recommended | `moveurbull@gmail.com`: new-booking alerts (comma-separate several) |
| `SITE_URL` | Optional | Base URL for links and the logo in emails. Default `https://www.moveurbull.com` |

Without `RESEND_API_KEY` or `MAIL_FROM`, no email is sent. Without `ADMIN_NOTIFY_EMAIL`, only the admin alert is skipped.

**Local:** put them in `.env.local` (git-ignored) and restart `npm run dev`.

**Production (Vercel):** Project → Settings → Environment Variables. Add each variable for the **Production** environment, then **redeploy**: Vercel only applies changed variables to new deployments. For **Preview** deployments, either leave email unset (bookings still work, no email is sent) or set `ADMIN_NOTIFY_EMAIL` to a different inbox, so test bookings on preview URLs don't alert the real one.

### Verifying

1. Make a booking with a Resend test address as the customer email, such as `delivered+check@resend.dev`. Never use a real customer's address.
2. In Resend → Emails, confirm two emails are **Delivered**, both from `bookings@moveurbull.com`:
   - "We got your move request …", with reply-to `moveurbull@gmail.com`.
   - "New booking: …", sent to the admin address, with reply-to the test customer.
3. In Vercel → Logs, search for `EMAIL FAILED` or `EMAIL NOT SENT`. There should be no matches.
4. Remove the test booking: Deny it in `/admin` (which marks it cancelled), or delete its row from the `jobs` table in Supabase.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
