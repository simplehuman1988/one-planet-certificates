import type { Metadata } from "next";
import Link from "next/link";
import { decodeCertToken, formatDate } from "@/lib/backend-core.mjs";

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ ref?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const cert = decodeCertToken(token);
  if (!cert) {
    return { title: "ONE — Free Eco-Action Certificate" };
  }
  return {
    title: `${cert.actionHeadline} — ${cert.recipient} | ONE`,
    description: `${cert.giver} dedicated a free ONE eco-action certificate to ${cert.recipient}. Pay it forward and earn 1 AED/day + Daily Golden Drop food vouchers.`
  };
}

export default async function SharedCertificatePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const { ref } = await searchParams;
  const cert = decodeCertToken(token);

  if (!cert) {
    return (
      <main className="container page-main" style={{ padding: "80px 24px", textAlign: "center" }}>
        <h1>Certificate link not found</h1>
        <p style={{ color: "var(--slate)", marginBottom: 24 }}>
          This link may have been mistyped. You can create 5 free eco-action certificates anytime.
        </p>
        <Link href="/" className="btn btn-primary btn-lg">
          Create 5 free certificates →
        </Link>
      </main>
    );
  }

  const payItForwardHref = ref
    ? `/?ref=${encodeURIComponent(ref)}&from=${encodeURIComponent(cert.giver)}`
    : `/?from=${encodeURIComponent(cert.giver)}`;

  return (
    <main className="container page-main" style={{ padding: "56px 24px 80px" }}>
      <div style={{ maxWidth: 780, margin: "0 auto", textAlign: "center" }}>
        <span className="eyebrow">
          <span className="eyebrow-dot" /> 100% Free Gift · ONE Planet, ONE Action, ONE Achievement
        </span>
        <h1 style={{ marginTop: 14, fontSize: 38, letterSpacing: "-0.03em" }}>
          {cert.actionHeadline}
        </h1>
        <p style={{ color: "var(--slate)", fontSize: 16 }}>
          Dedicated to <strong>{cert.recipient}</strong> from <strong>{cert.giver}</strong> ·{" "}
          {formatDate(cert.date)}
        </p>

        <div
          className="cert-preview-card"
          data-cert={cert.theme || "nordic"}
          style={{ margin: "28px auto", textAlign: "left", maxWidth: 660 }}
        >
          <div className="cert-preview-inner" style={{ padding: 28 }}>
            <div className="cert-preview-text" style={{ width: "100%" }}>
              <div className="cert-lead">{cert.actionHeadline}</div>
              <p className="cert-name">{cert.recipient}</p>
              <p className="cert-giver">from {cert.giver}</p>
              <p style={{ marginTop: 14, fontSize: 14.5, lineHeight: 1.6, opacity: 0.9 }}>
                “{cert.message}”
              </p>
              <div className="cert-meta" style={{ marginTop: 18 }}>
                <span className="cert-free-tag tnum">{cert.id}</span>
                <span>{cert.place || "ONE Planet"}</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#f5fafe",
            border: "1px solid #d9ebf8",
            borderRadius: 18,
            padding: 24,
            marginTop: 24
          }}
        >
          <h2 style={{ margin: "0 0 8px", fontSize: 22 }}>
            Pay it forward &amp; unlock your friend&apos;s Golden Ticket
          </h2>
          <p style={{ margin: "0 0 18px", fontSize: 14.5, color: "var(--slate)" }}>
            Verify your phone via OTP and complete 1 quick eco-action to get 5 free certificates,
            earn <strong>1 AED/day</strong>, and enter the Daily Golden Drop (100% OFF food up to 50 AED).
          </p>
          <Link href={payItForwardHref} className="btn btn-primary btn-lg">
            Complete 1 Eco-Action &amp; Claim 5 Free Certificates →
          </Link>
        </div>
      </div>
    </main>
  );
}
