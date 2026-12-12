import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { eq, from, update } = vi.hoisted(() => ({
  eq: vi.fn(),
  from: vi.fn(),
  update: vi.fn()
}));

vi.mock("./supabase", () => ({
  supabase: { from }
}));

import { saveWorkspaceBranding, saveWorkspaceBusinessType } from "./workspaceProfile";

beforeEach(() => {
  vi.resetAllMocks();
  eq.mockResolvedValue({ error: null });
  update.mockReturnValue({ eq });
  from.mockReturnValue({ update });
  const values = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  });
});

describe("workspace branding persistence", () => {
    it("updates only branding fields and requires a returned workspace", async () => {
      const maybeSingle = vi.fn().mockResolvedValue({ data: { id: "workspace-id" }, error: null });
      eq.mockReturnValue({ select: () => ({ maybeSingle }) });
      const branding = { logoUrl: "https://example.com/logo.png", primaryColor: "#123456", accentColor: "#abcdef" };
      await expect(saveWorkspaceBranding("workspace-id", branding)).resolves.toEqual(branding);
      expect(update).toHaveBeenCalledWith({ logo_url: branding.logoUrl, primary_color: branding.primaryColor, accent_color: branding.accentColor });
    });

    it("reports denied updates and invalid logos instead of pretending they were saved", async () => {
      eq.mockReturnValue({ select: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) });
      await expect(saveWorkspaceBranding("workspace-id", { logoUrl: "", primaryColor: "#123456", accentColor: "#abcdef" }))
        .rejects.toThrow("workspace update not permitted");
      await expect(saveWorkspaceBranding("workspace-id", { logoUrl: "http://example.com/logo.png", primaryColor: "#123456", accentColor: "#abcdef" }))
        .rejects.toThrow("public HTTPS");
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("workspace business profile persistence", () => {
  it("saves the business type and custom description and caches them after the database update", async () => {
    await expect(saveWorkspaceBusinessType("workspace-id", "cafe-pub")).resolves.toEqual({
      businessType: "cafe-pub",
      businessDescription: ""
    });

    expect(from).toHaveBeenCalledWith("workspaces");
    expect(update).toHaveBeenCalledWith({ business_type: "cafe-pub", business_description: null });
    expect(eq).toHaveBeenCalledWith("id", "workspace-id");
  });

  it("requires a description when saving an unlisted business", async () => {
    await expect(saveWorkspaceBusinessType("workspace-id", "other")).rejects.toThrow("Describe your business");
    expect(from).not.toHaveBeenCalled();
  });

  it("requires and persists a business name with the business profile", async () => {
    await expect(saveWorkspaceBusinessType("workspace-id", "cafe-pub", "", "  Green Garden Cafe  ")).resolves.toEqual({
      companyName: "Green Garden Cafe",
      businessType: "cafe-pub",
      businessDescription: ""
    });

    expect(update).toHaveBeenCalledWith({
      name: "Green Garden Cafe",
      business_type: "cafe-pub",
      business_description: null
    });
  });

  it("rejects an empty business name before writing", async () => {
    await expect(saveWorkspaceBusinessType("workspace-id", "cafe-pub", "", "   ")).rejects.toThrow("Enter your business name");
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects unknown categories before writing", async () => {
    await expect(saveWorkspaceBusinessType("workspace-id", "unknown")).rejects.toThrow("valid business type");
    expect(from).not.toHaveBeenCalled();
  });
});
