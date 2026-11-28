import React, { useEffect } from "react";
import CottonLogo from "../components/CottonLogo";

const policySections = [
  {
    title: "1. Information We Collect",
    paragraphs: [
      "Depending on how you use the application, the following information may be entered or processed:",
    ],
    bullets: [
      "Labourer names and contact details, if provided.",
      "Cotton picking records, including dates and weight in kilograms.",
      "Cotton field names and related details.",
      "Per-kilogram labour rates and calculated earnings.",
      "Payment records, including amounts paid and pending balances.",
      "Other information you voluntarily enter into the application.",
    ],
    after: ["Please avoid entering sensitive personal information that is not required for using the app."],
  },
  {
    title: "2. How We Use Information",
    paragraphs: ["Information entered into Krushi Hishob is used to:"],
    bullets: [
      "Maintain labourer records.",
      "Track daily cotton picking quantities.",
      "Calculate labour earnings.",
      "Record full and partial payments.",
      "Calculate outstanding payment balances.",
      "Generate summaries and reports.",
      "Maintain and improve the application's functionality.",
    ],
  },
  {
    title: "3. Data Storage and Security",
    paragraphs: [
      "Information entered into the application may be stored and processed using the hosting and database services configured for Krushi Hishob.",
      "We take reasonable measures to protect information against unauthorised access, alteration, disclosure or destruction.",
      "However, no method of electronic storage or transmission is completely secure, and we cannot guarantee absolute security.",
    ],
  },
  {
    title: "4. Sharing of Information",
    paragraphs: [
      "We do not sell users' personal information.",
      "Information may be processed by third-party service providers that support the operation, hosting, storage or maintenance of the application.",
      "Information may also be disclosed when required by applicable law or a valid legal request.",
    ],
  },
  {
    title: "5. Data Retention and Deletion",
    paragraphs: [
      "Information is retained for as long as necessary to provide the application's functionality or fulfil applicable legal obligations.",
      "If you want to request deletion of information associated with your use of Krushi Hishob, contact us using the support details below.",
      "We will review and respond to reasonable deletion requests, subject to applicable legal requirements and technical limitations.",
    ],
  },
  {
    title: "6. Third-Party Services",
    paragraphs: [
      "Krushi Hishob may rely on third-party services for hosting, database storage and application delivery.",
      "Those services may process information according to their own privacy policies and terms.",
      "We encourage users to review the privacy policies of relevant service providers.",
    ],
  },
  {
    title: "7. Children's Privacy",
    paragraphs: [
      "Krushi Hishob is intended for farmers and general users. It is not specifically designed for children.",
      "We do not knowingly seek to collect personal information from children.",
    ],
  },
  {
    title: "8. Changes to This Privacy Policy",
    paragraphs: [
      "We may update this Privacy Policy when application features, data practices or legal requirements change.",
      "Any updated version will be published on this page with a revised effective date.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Privacy Policy | Krushi Hishob";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="privacy-page">
      <header className="privacy-header">
        <a className="privacy-brand" href="/" aria-label="Krushi Hishob home">
          <span className="privacy-logo">
            <CottonLogo size={34} />
          </span>
          <span>Krushi Hishob</span>
        </a>
        <a className="privacy-back-link" href="/">Back to app</a>
      </header>

      <main className="privacy-main">
        <article className="privacy-card">
          <div className="privacy-intro">
            <span className="privacy-eyebrow">Krushi Hishob</span>
            <h1>Privacy Policy</h1>
            <p className="privacy-effective-date">Effective Date: 28 November 2026</p>
            <p className="privacy-application-name"><strong>Application Name:</strong> Krushi Hishob</p>
            <p>
              Krushi Hishob (&quot;we&quot;, &quot;our&quot;, or &quot;the app&quot;) is a
              farmer-focused application designed to help farmers manage cotton picking
              records, labour information, earnings and payments.
            </p>
            <p>
              We respect your privacy and are committed to explaining how information is
              handled when you use Krushi Hishob.
            </p>
          </div>

          {policySections.map((section) => (
            <section className="privacy-section" key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets && (
                <ul>
                  {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                </ul>
              )}
              {section.after?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}

          <section className="privacy-section">
            <h2>9. Contact Us</h2>
            <p>For privacy-related questions, concerns or data deletion requests, contact:</p>
            <ul className="privacy-contact-list">
              <li><strong>Application:</strong> Krushi Hishob</li>
              <li><strong>Support Email:</strong> krushishob@gmail.com </li>
              <li><strong>Website:</strong> <a href="https://krushi-hishob.vercel.app/">https://krushi-hishob.vercel.app/</a></li>
            </ul>
          </section>
        </article>
      </main>

      <footer className="privacy-footer">
        <span>Made with care for Indian cotton farmers</span>
        <a href="/">Return to Krushi Hishob</a>
      </footer>
    </div>
  );
}
