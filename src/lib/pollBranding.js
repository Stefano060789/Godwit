import { readPollMeta } from "./pollMeta";

export const DEFAULT_PRIMARY_COLOR = "#0f766e";
export const DEFAULT_ACCENT_COLOR = "#172b2b";

export function getContrastingTextColor(backgroundColor) {
  const hex = typeof backgroundColor === "string" ? backgroundColor.trim() : "";
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(hex);
  if (!match) return "#172b2b";

  const digits = match[1].length === 3
    ? [...match[1]].map((digit) => digit + digit).join("")
    : match[1];
  const channels = [0, 2, 4].map((index) => {
    const value = Number.parseInt(digits.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? "#172b2b" : "#fff8e9";
}

function parseHex(color) {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(typeof color === "string" ? color.trim() : "");
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join("") : match[1];
  return [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16));
}

function relativeLuminance(rgb) {
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

// Darkens a brand colour until it is readable as text or a border on a white surface.
export function getReadableBrandColor(color, fallback = DEFAULT_PRIMARY_COLOR) {
  let rgb = parseHex(color) || parseHex(fallback);
  for (let step = 0; step < 20 && 1.05 / (relativeLuminance(rgb) + 0.05) < 4.5; step += 1) {
    rgb = rgb.map((channel) => Math.round(channel * 0.88));
  }
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

// Computes a subtle surface background: 8% primary tint over 92% white.
export function getBrandSurfaceColor(primaryColor) {
  const rgb = parseHex(primaryColor) || parseHex(DEFAULT_PRIMARY_COLOR);
  const tinted = rgb.map((channel) => Math.round(channel * 0.08 + 255 * 0.92));
  return `#${tinted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function getPollBranding(poll) {
  const pollMeta = readPollMeta(poll?.id);
  return {
    brandName: poll?.brand_name ?? pollMeta.brand_name ?? "",
    logoUrl: poll?.brand_logo_url ?? pollMeta.brand_logo_url ?? "",
    primaryColor: poll?.brand_primary_color ?? pollMeta.brand_primary_color ?? DEFAULT_PRIMARY_COLOR,
    accentColor: poll?.brand_accent_color ?? pollMeta.brand_accent_color ?? DEFAULT_ACCENT_COLOR
  };
}

const WORKSPACE_DEFAULT_NAME = "Godwit";
const WORKSPACE_DEFAULT_PRIMARY_COLOR = "#2563eb";
const WORKSPACE_DEFAULT_ACCENT_COLOR = "#0f172a";

function isPublicHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Resolves branding for visitor pages: poll → workspace → Godwit defaults.
// Each field falls back independently so a poll that only sets a logo still inherits
// the workspace colours. workspaceBranding is optional (from the public branding RPC).
export function resolveVisitorBranding(poll, workspaceBranding = null) {
  const pollMeta = readPollMeta(poll?.id);
  const pollValues = {
    brandName: poll?.brand_name ?? pollMeta.brand_name ?? "",
    logoUrl: poll?.brand_logo_url ?? pollMeta.brand_logo_url ?? "",
    primaryColor: poll?.brand_primary_color ?? pollMeta.brand_primary_color ?? "",
    accentColor: poll?.brand_accent_color ?? pollMeta.brand_accent_color ?? ""
  };
  const workspace = workspaceBranding || {};
  const workspaceLogo = isPublicHttpsUrl(workspace.logo_url) ? workspace.logo_url : "";
  const workspaceName = typeof workspace.name === "string" ? workspace.name.trim() : "";
  const workspacePrimary = workspace.primary_color || "";
  const workspaceAccent = workspace.accent_color || "";

  const pollHasBranding = Boolean(pollValues.brandName || pollValues.logoUrl || pollValues.primaryColor || pollValues.accentColor);
  const workspaceHasBranding = Boolean(
    (workspaceName && workspaceName !== WORKSPACE_DEFAULT_NAME) ||
    workspaceLogo ||
    (workspacePrimary && workspacePrimary !== WORKSPACE_DEFAULT_PRIMARY_COLOR) ||
    (workspaceAccent && workspaceAccent !== WORKSPACE_DEFAULT_ACCENT_COLOR)
  );

  const brandName = pollValues.brandName || (workspaceHasBranding ? workspaceName : "") || "Godwit";
  const logoUrl = pollValues.logoUrl || workspaceLogo;
  const primaryColor = pollValues.primaryColor ||
    (workspaceHasBranding ? workspacePrimary : "") ||
    DEFAULT_PRIMARY_COLOR;
  const accentColor = pollValues.accentColor ||
    (workspaceHasBranding ? workspaceAccent : "") ||
    DEFAULT_ACCENT_COLOR;

  let source = "default";
  if (pollHasBranding) source = "poll";
  else if (workspaceHasBranding) source = "workspace";

  return { brandName, logoUrl, primaryColor, accentColor, source };
}
