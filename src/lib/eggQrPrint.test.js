import { describe, expect, it } from "vitest";
import { createEggQrArtwork, EGG_PRINT_FORMATS, eggPrintDimensions, eggPrintDocument, normalizePrintBranding } from "./eggQrPrint";

describe("Egg QR artwork and printing", () => {
  it.each(Object.keys(EGG_PRINT_FORMATS))("fits the %s paper and matches reported QR dimensions", format => {
    const paper = eggPrintDimensions(format);
    expect(paper.artworkWidth).toBeLessThanOrEqual(paper.width - 16);
    expect(paper.artworkHeight).toBeLessThanOrEqual(paper.height - 16);
    expect(paper.qrWidth).toBe(paper.artworkWidth * .75);
    expect(paper.artworkHeight).toBe(paper.artworkWidth * 1.2);
  });
  it("generates a large vector QR inside the Egg with only the gold bird mark and captions below", async () => {
    const artwork = await createEggQrArtwork("https://hellogodwit.com/qr/example?via=qr", {
      caption: '<script>alert("x")</script>', logoDataUrl: "data:image/png;base64,abc"
    });
    const svg = decodeURIComponent(artwork.split(",").slice(1).join(","));
    expect(svg).toContain('viewBox="0 0 400 480"');
    expect(svg).toContain('x="50" y="115" width="300" height="300"');
    expect(svg).toContain('x="171" y="15" width="58" height="58"');
    expect(svg).toContain('font-size="13" font-weight="700">hellogodwit.com</text>');
    expect(svg).toContain('y="454" text-anchor="middle"');
    expect(svg).toContain('font-size="18" font-weight="700">&lt;script&gt;');
    expect(svg.indexOf("&lt;script&gt;</text>")).toBeLessThan(svg.indexOf("hellogodwit.com"));
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("api.qrserver.com");
    const embeddedQr = decodeURIComponent(svg.match(/href="data:image\/svg\+xml;charset=utf-8,([^"]+)"/)[1]);
    expect(embeddedQr).toContain("<svg");
    expect(embeddedQr).toContain('stroke="#102e2b"');
  });
  it("provides mobile viewport, size controls and safe dashboard return in the print document", () => {
    const html = eggPrintDocument({ t: (key, options) => options.defaultValue, format: "a6", returnUrl: '/admin?tab=engagement&name="<bad>"' });
    expect(html).toContain('name="viewport"');
    expect(html).toContain('id="paper-size"');
    expect(html).toContain('value="a6" selected');
    expect(html).toContain('id="artwork-size"');
    expect(html).toContain('id="qr-size"');
    expect(html).toContain(".print-controls{position:static;grid-row:1");
    expect(html).toContain('name=&quot;&lt;bad&gt;&quot;');
    expect(html).toContain(".print-controls{display:none!important}");
  });
  it("keeps the default artwork unchanged when no branding is supplied", async () => {
    const artwork = await createEggQrArtwork("https://hellogodwit.com/qr/example", {
      caption: "Scan to view", logoDataUrl: "data:image/png;base64,abc"
    });
    const svg = decodeURIComponent(artwork.split(",").slice(1).join(","));
    expect(svg).toContain('fill="#fffdf7" stroke="#ba985f"');
    expect(svg).toContain('y="432" text-anchor="middle" fill="#284542"');
    expect(svg).toContain('y="454" text-anchor="middle" fill="#725326"');
    const embeddedQr = decodeURIComponent(svg.match(/href="data:image\/svg\+xml;charset=utf-8,([^"]+)"/)[1]);
    expect(embeddedQr).toContain('stroke="#102e2b"');
  });
  it("personalizes the printed artwork with the business name and brand colors", async () => {
    const artwork = await createEggQrArtwork("https://hellogodwit.com/qr/example", {
      caption: "Scan to view",
      logoDataUrl: "data:image/png;base64,abc",
      branding: { brandName: "Cafe Aurora", logoUrl: "https://example.com/logo.png", primaryColor: "#0f766e", accentColor: "#b45309" }
    });
    const svg = decodeURIComponent(artwork.split(",").slice(1).join(","));
    expect(svg).toContain('font-size="18" font-weight="700">Cafe Aurora</text>');
    expect(svg).toContain('font-size="13">Scan to view</text>');
    expect(svg).toContain('y="462" text-anchor="middle"');
    expect(svg).not.toContain('fill="#fffdf7"');
    const embeddedQr = decodeURIComponent(svg.match(/href="data:image\/svg\+xml;charset=utf-8,([^"]+)"/)[1]);
    expect(embeddedQr).not.toContain('stroke="#102e2b"');
  });
  it("escapes the business name in the printed artwork", async () => {
    const artwork = await createEggQrArtwork("https://hellogodwit.com/qr/example", {
      caption: "Scan to view",
      logoDataUrl: "data:image/png;base64,abc",
      branding: { brandName: "<script>alert(1)</script>" }
    });
    const svg = decodeURIComponent(artwork.split(",").slice(1).join(","));
    expect(svg).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(svg).not.toContain("<script>");
  });
  it("rejects unsafe branding values before they reach the artwork", () => {
    expect(normalizePrintBranding(null)).toBeNull();
    expect(normalizePrintBranding({})).toBeNull();
    expect(normalizePrintBranding({ logoUrl: "javascript:alert(1)" })).toBeNull();
    expect(normalizePrintBranding({ logoUrl: "http://example.com/logo.png" })).toBeNull();
    expect(normalizePrintBranding({ logoUrl: "https://example.com/logo.png" }).logoUrl).toBe("https://example.com/logo.png");
  });
});
