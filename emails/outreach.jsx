import { Html, Head, Body, Container, Section, Heading, Text, Button, Hr, Link } from "@react-email/components";

export function OutreachEmail({ subject, preview, body, ctaUrl, ctaText, unsubscribeUrl }) {
  return (
    <Html lang="en">
      <Head />
      <Body style={{ margin: 0, padding: 0, fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "20px" }}>
          <Section style={{ backgroundColor: "#ffffff", borderRadius: "8px", padding: "32px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
            <Heading as="h1" style={{ fontSize: "24px", fontWeight: "600", color: "#0b1a33", marginBottom: "16px" }}>
              {subject}
            </Heading>
            <Text style={{ fontSize: "16px", lineHeight: "1.6", color: "#334155", marginBottom: "24px" }}>
              {body}
            </Text>
            {ctaUrl && ctaText && (
              <Section style={{ textAlign: "center", marginBottom: "24px" }}>
                <Button
                  href={ctaUrl}
                  style={{
                    display: "inline-block",
                    backgroundColor: "#0b1a33",
                    color: "#ffffff",
                    padding: "12px 24px",
                    borderRadius: "6px",
                    textDecoration: "none",
                    fontWeight: "600",
                    fontSize: "16px",
                  }}
                >
                  {ctaText}
                </Button>
              </Section>
            )}
            <Hr style={{ borderColor: "#e2e8f0", margin: "24px 0" }} />
            <Text style={{ fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>
              You received this email because you interacted with a Godwit campaign.
              <Link href={unsubscribeUrl} style={{ color: "#94a3b8", textDecoration: "underline" }}>
                Unsubscribe
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}