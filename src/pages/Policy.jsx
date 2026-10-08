import { Link, useParams } from "react-router-dom";
import SiteLayout from "../components/SiteLayout";
import { BUSINESS } from "../data/site";

// ✅ Policy pages every real business website needs (payment providers ask for them too).
// ⚠️ Confirm the refund percentages and days with Dhumal Decorator — they are his business rules.
const UPDATED = "29 September 2026";

const contact = (
  <>
    {BUSINESS.legalName}, {BUSINESS.address} — via our{" "}
    <Link to="/contact" className="text-purple-700 underline">
      Contact page
    </Link>{" "}
    or by replying to any email from us.
  </>
);

const POLICIES = {
  terms: {
    title: "Terms & Conditions",
    sections: [
      [
        "About us",
        <>
          This website is run by {BUSINESS.legalName} ({BUSINESS.owner}), {BUSINESS.address}. By creating an account or making a
          booking you agree to these terms.
        </>,
      ],
      [
        "Bookings",
        <>
          A booking is a request for decoration on the date(s) and at the venue you give. A UPI booking is confirmed once the
          advance (or full amount) is received and verified. A cash booking is confirmed when Dhumal Decorator accepts it.
          Please make sure your name, mobile number, dates and venue are correct.
        </>,
      ],
      [
        "Designs and themes",
        <>
          Photos on the website show our earlier work and are for reference. Flowers, colours and props can vary slightly with
          season, availability and venue size — we always keep to the chosen theme. For custom themes, the price is given as a
          quote, and the booking starts only after you accept it.
        </>,
      ],
      [
        "Prices and payment",
        <>
          Prices are in Indian Rupees and shown for each package. We accept only UPI and cash. For UPI, amounts up to ₹1,00,000
          can be paid in full or as a 50% advance; larger amounts are paid as a 50% advance (in parts of up to ₹1,00,000 because
          of UPI limits) and the rest after the event. Cash is paid directly to Dhumal Decorator. We never ask for your UPI PIN.
        </>,
      ],
      [
        "Your responsibilities",
        <>
          Please arrange access to the venue at the agreed set-up time and any permissions the venue needs. Decoration material
          (stands, props, lights, cloth) belongs to us and is taken back after the event; damage caused by guests may be charged.
        </>,
      ],
      [
        "Changes and cancellations",
        <>
          See our{" "}
          <Link to="/policy/refund" className="text-purple-700 underline">
            Cancellation & Refund Policy
          </Link>
          .
        </>,
      ],
      [
        "Events outside our control",
        <>
          If an event cannot happen because of things outside anyone's control (for example extreme weather, government
          orders), we will offer a new date or a refund as described in the refund policy.
        </>,
      ],
      ["Law", <>These terms follow the laws of India. Any dispute will be handled by the courts in Goa.</>],
      ["Contact", contact],
    ],
  },

  refund: {
    title: "Cancellation & Refund Policy",
    sections: [
      [
        "If you cancel",
        <ul className="list-disc pl-5 space-y-1">
          <li>30 days or more before the event: the full amount paid is refunded.</li>
          <li>7 to 29 days before the event: 50% of the advance is refunded.</li>
          <li>Less than 7 days before the event: the advance is not refunded, because flowers and material are already bought.</li>
          <li>Any amount paid above the advance is always refunded in full if the decoration was not done.</li>
        </ul>,
      ],
      [
        "If we cancel",
        <>If Dhumal Decorator has to cancel your booking for any reason, you get a full refund of everything you paid.</>,
      ],
      [
        "Changing the date",
        <>
          Within 2 days of booking you can change the date, venue, guests and contact details yourself from My Bookings → Edit.
          After that, you can move your booking to another date once, free of charge, if you tell us at least 7 days before the
          event and the new date is available.
        </>,
      ],
      [
        "How refunds are paid",
        <>
          UPI payments are refunded to the same UPI account within 7 working days. Cash payments are refunded in cash or by UPI,
          as you prefer. You'll get an email when the booking is cancelled.
        </>,
      ],
      [
        "How to cancel",
        <>
          Within 2 days of booking: open My Bookings and press Cancel. After that: send a message from the Contact page (with
          your booking number) or reply to your booking email. The refund rules above apply in both cases.
        </>,
      ],
      ["Contact", contact],
    ],
  },

  privacy: {
    title: "Privacy Policy",
    sections: [
      [
        "What we collect",
        <>
          Your name, email address and mobile number (when you sign up); event details such as dates, venue, number of guests
          and chosen designs; photos you upload for a custom theme; and for UPI payments, the amount and the UPI reference
          number (UTR) you enter.
        </>,
      ],
      [
        "What we don't collect",
        <>We never see or store your UPI PIN, bank account password or card details. Your password is stored only in encrypted (hashed) form.</>,
      ],
      [
        "Why we use it",
        <>
          To manage your bookings, confirm payments, send booking emails, reminders and receipts, and reply to your messages.
          We don't sell or share your details with anyone for advertising.
        </>,
      ],
      [
        "Who can see it",
        <>
          Only Dhumal Decorator (through the admin panel). Emails are sent through our email provider. Your details are shared
          with others only if the law requires it.
        </>,
      ],
      [
        "Stored on your device",
        <>
          The website keeps your login on your own browser (local storage) so you stay signed in. Logging out removes it. We
          don't use advertising or tracking cookies.
        </>,
      ],
      [
        "How long we keep it",
        <>
          Booking and payment records are kept as long as needed for our accounts. You can ask us to delete your account and
          personal details at any time from the Contact page.
        </>,
      ],
      ["Contact", contact],
    ],
  },
};

export default function Policy() {
  const { slug } = useParams();
  const policy = POLICIES[slug] || POLICIES.terms;

  return (
    <SiteLayout>
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 md:pt-14 pb-10">
        <p className="eyebrow">{BUSINESS.name}</p>
        <h1 className="text-3xl sm:text-4xl text-purple-900 mt-2">{policy.title}</h1>
        <p className="text-sm text-ink/50 mt-2">Last updated: {UPDATED}</p>

        <div className="mt-8 space-y-7 bg-white rounded-3xl shadow-soft p-6 sm:p-10">
          {policy.sections.map(([heading, body]) => (
            <section key={heading}>
              <h2 className="text-xl text-purple-900 mb-2">{heading}</h2>
              <div className="text-ink/75 leading-relaxed text-[15px]">{body}</div>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 mt-6 text-sm">
          {Object.entries(POLICIES)
            .filter(([k]) => k !== slug)
            .map(([k, p]) => (
              <Link key={k} to={`/policy/${k}`} className="text-purple-700 hover:underline">
                {p.title} →
              </Link>
            ))}
        </div>
      </main>
    </SiteLayout>
  );
}
