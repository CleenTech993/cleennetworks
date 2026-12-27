import { createFileRoute, Link } from "@tanstack/react-router";
import { Brand } from "@/components/brand";

/** Set this to the address people should write to about their data. */
const CONTACT_EMAIL = "";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — NetGrid" },
      { name: "description", content: "How NetGrid collects, uses and protects personal data." },
    ],
  }),
  component: PrivacyPage,
});

const SECTIONS: [string, string[]][] = [
  [
    "About NetGrid",
    [
      "NetGrid is software that internet service providers (ISPs) use to run their networks: routers, Wi-Fi hotspot and PPPoE customers, packages, payments and billing.",
      "For its customers’ data, each ISP decides what is collected and why, and NetGrid processes it on the ISP’s behalf. For ISP account data, NetGrid is responsible.",
    ],
  ],
  [
    "Google sign-in",
    [
      "If you choose “Continue with Google”, we receive your name, email address and profile picture from Google. We use them only to create your account, sign you in and identify you in the console.",
      "We do not access your Gmail, Drive, contacts or calendar. We do not sell Google user data or use it for advertising.",
      "Our use of information received from Google APIs follows the Google API Services User Data Policy, including its Limited Use requirements.",
    ],
  ],
  [
    "Data we collect",
    [
      "ISP accounts: name, email address, business name, phone number and sign-in security records.",
      "ISP customers: names, phone numbers, account usernames, device MAC and IP addresses, packages, connection sessions and data usage, and support messages.",
      "Payments: phone numbers, amounts, M-Pesa transaction codes and payer names returned by Safaricom.",
      "Technical data: server logs and browser storage needed to keep you signed in and remember preferences.",
    ],
  ],
  [
    "How we use it",
    [
      "To provide internet access and the console, process payments, calculate platform invoices, send service messages, give support, prevent abuse and meet legal obligations.",
    ],
  ],
  [
    "Who we share it with",
    [
      "Service providers that run parts of NetGrid, such as hosting (Vercel), database and authentication (Supabase), payments (Safaricom M-Pesa), and email, SMS or messaging providers. Optional assistant features send the information needed to answer a request to an AI provider.",
      "We also disclose data when the law requires it. We do not sell personal data.",
    ],
  ],
  [
    "Storage and security",
    [
      "Data is sent over encrypted connections and access is limited by account and role. Some providers may process data outside Kenya.",
      "We keep data while an account is active and as long as needed for billing, security and legal records.",
    ],
  ],
  [
    "Your rights",
    [
      "Under Kenya’s Data Protection Act, 2019 you may ask to access, correct or delete your personal data, or object to its use. You may also complain to the Office of the Data Protection Commissioner.",
      "If you are a customer of an ISP, contact that ISP first. You can remove NetGrid’s Google access at any time in your Google Account settings.",
    ],
  ],
];

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <Link to="/" aria-label="NetGrid home">
        <Brand />
      </Link>
      <h1 className="mt-8 text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated 27 December 2026</p>
      {SECTIONS.map(([title, paragraphs]) => (
        <section key={title} className="mt-8">
          <h2 className="text-lg font-semibold">{title}</h2>
          {paragraphs.map((text) => (
            <p key={text} className="mt-2 leading-relaxed">
              {text}
            </p>
          ))}
        </section>
      ))}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Contact</h2>
        <p className="mt-2 leading-relaxed">
          {CONTACT_EMAIL ? (
            <>
              Privacy questions and requests:{" "}
              <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
            </>
          ) : (
            "Send privacy questions and requests to the support email shown on our Google sign-in screen."
          )}
        </p>
      </section>
    </main>
  );
}
