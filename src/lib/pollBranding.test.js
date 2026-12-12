import { describe, expect, it } from "vitest";
import { getContrastingTextColor, getReadableBrandColor, getBrandSurfaceColor, resolveVisitorBranding } from "./pollBranding";

describe("getContrastingTextColor", () => {
  it("uses dark text on a light green brand color", () => {
    expect(getContrastingTextColor("#a8d5a2")).toBe("#172b2b");
  });

  it("uses light text on a dark brand color", () => {
    expect(getContrastingTextColor("#176f68")).toBe("#fff8e9");
  });

  it("accepts three-digit hex colors", () => {
    expect(getContrastingTextColor("#fff")).toBe("#172b2b");
  });

  it("falls back to a readable dark foreground for invalid colors", () => {
    expect(getContrastingTextColor("not-a-color")).toBe("#172b2b");
  });
});

describe("getReadableBrandColor", () => {
  it("returns a readable color for light brand colors", () => {
    const result = getReadableBrandColor("#a8e6cf");
    expect(result).toMatch(/^#[0-9a-f]{6}$/i);
    expect(result).not.toBe("#a8e6cf");
  });

  it("returns fallback for invalid input", () => {
    expect(getReadableBrandColor("invalid")).toBe("#0f766e");
  });
});

describe("getBrandSurfaceColor", () => {
  it("returns a light tinted color", () => {
    const result = getBrandSurfaceColor("#0f766e");
    expect(result).toMatch(/^#[0-9a-f]{6}$/i);
    const match = /^#?([\da-f]{6})$/i.exec(result);
    const digits = match[1];
    const channels = [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16));
    expect(channels.every(c => c > 200)).toBe(true);
  });

  it("falls back to default primary for invalid input", () => {
    const result = getBrandSurfaceColor("invalid");
    expect(result).toBe(getBrandSurfaceColor("#0f766e"));
  });
});

describe("resolveVisitorBranding", () => {
  it("uses poll branding when present", () => {
    const poll = { id: 1, brand_name: "Test Brand", brand_logo_url: "https://example.com/logo.png", brand_primary_color: "#ff0000", brand_accent_color: "#00ff00" };
    const result = resolveVisitorBranding(poll, null);
    expect(result.brandName).toBe("Test Brand");
    expect(result.logoUrl).toBe("https://example.com/logo.png");
    expect(result.primaryColor).toBe("#ff0000");
    expect(result.accentColor).toBe("#00ff00");
    expect(result.source).toBe("poll");
  });

  it("falls back to workspace branding when poll has no branding", () => {
    const poll = { id: 1 };
    const workspaceBranding = { name: "Workspace Brand", logo_url: "https://example.com/ws-logo.png", primary_color: "#0000ff", accent_color: "#ffff00" };
    const result = resolveVisitorBranding(poll, workspaceBranding);
    expect(result.brandName).toBe("Workspace Brand");
    expect(result.logoUrl).toBe("https://example.com/ws-logo.png");
    expect(result.primaryColor).toBe("#0000ff");
    expect(result.accentColor).toBe("#ffff00");
    expect(result.source).toBe("workspace");
  });

  it("uses defaults when neither poll nor workspace has branding", () => {
    const poll = { id: 1 };
    const result = resolveVisitorBranding(poll, null);
    expect(result.brandName).toBe("Godwit");
    expect(result.logoUrl).toBe("");
    expect(result.primaryColor).toBe("#0f766e");
    expect(result.accentColor).toBe("#172b2b");
    expect(result.source).toBe("default");
  });

  it("uses defaults when workspace has only default values", () => {
    const poll = { id: 1 };
    const workspaceBranding = { name: "Godwit", logo_url: "", primary_color: "#2563eb", accent_color: "#0f172a" };
    const result = resolveVisitorBranding(poll, workspaceBranding);
    expect(result.source).toBe("default");
  });
});
