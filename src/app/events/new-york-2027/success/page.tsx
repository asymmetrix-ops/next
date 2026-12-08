import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Registration confirmed | Asymmetrix Summit New York 2027",
  robots: { index: false, follow: false },
};

const bodyStyle: React.CSSProperties = {
  fontSize: "16px",
  lineHeight: "25px",
  color: "#000B29",
  margin: 0,
};

const smallStyle: React.CSSProperties = {
  fontSize: "14px",
  lineHeight: "22px",
  color: "#5A6272",
  margin: 0,
};

export default function NewYorkPaymentSuccessPage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F7F8FC",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "560px",
          background: "#FFFFFF",
          border: "1px solid #EBECEE",
          borderTop: "3px solid #536FF0",
          borderRadius: "4px",
          padding: "44px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "32px",
          }}
        >
          <Image src="/icons/logo.svg" alt="Asymmetrix" width={28} height={28} />
          <span
            style={{
              fontSize: "14px",
              fontWeight: 700,
              letterSpacing: "1.5px",
              color: "#000B29",
            }}
          >
            ASYMMETRIX{" "}
            <span
              style={{ fontWeight: 400, color: "#536FF0", letterSpacing: "1px" }}
            >
              Summit
            </span>
          </span>
        </div>

        <p style={{ ...bodyStyle, marginBottom: "12px" }}>
          Thank you for registering for the Asymmetrix Summit New York 2027.
        </p>
        <p style={{ ...bodyStyle, marginBottom: "28px" }}>
          Your payment has been received and your registration is now confirmed.
          We are looking forward to welcoming you.
        </p>

        <p style={{ ...smallStyle, marginBottom: "24px" }}>
          We&rsquo;ll be in touch with further details in due course. If you have
          any questions in the meantime, please feel free to reach out to our
          team at{" "}
          <a
            href="mailto:events@asymmetrixintelligence.com"
            style={{ color: "#1138D4" }}
          >
            events@asymmetrixintelligence.com
          </a>
          .
        </p>

        <p style={smallStyle}>
          Kind regards,
          <br />
          Asymmetrix team
        </p>
      </div>
    </div>
  );
}
