export function extractWebsiteText(html) {
  const descriptions = [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map(([tag]) => {
      const descriptionTag = /\b(?:name|property)\s*=\s*["'](?:description|og:description)["']/i.test(tag);
      return descriptionTag ? tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1] : null;
    })
    .filter(Boolean);
  const visibleText = html
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ");
  return [html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1], ...descriptions, visibleText]
    .filter(Boolean)
    .join(" ")
    .replace(/&commat;|&#0*64;|&#x0*40;/gi, "@")
    .replace(/&period;|&#0*46;|&#x0*2e;/gi, ".")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function resolveUrl(baseUrl, candidate) {
  if (!candidate) return null;
  try {
    const url = new URL(candidate, baseUrl);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function isValidHexColor(value) {
  return /^#?([\da-f]{3}|[\da-f]{6})$/i.test(value);
}

function normalizeHexColor(value) {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(value);
  if (!match) return null;
  const digits = match[1].length === 3
    ? [...match[1]].map((digit) => digit + digit).join("")
    : match[1];
  return `#${digits}`;
}

export function extractWebsiteBranding(html, baseUrl) {
  const branding = { logoUrl: null, primaryColor: null, accentColor: null };
  let ogImage = null;
  for (const [tag] of html.matchAll(/<(?:meta|link)\b[^>]*>/gi)) {
    const attribute = (name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1]?.trim() || "";
    const name = (attribute("name") || attribute("property")).toLowerCase();
    const content = attribute("content");
    if (["theme-color", "og:theme-color"].includes(name) && isValidHexColor(content) && !branding.primaryColor) {
      branding.primaryColor = normalizeHexColor(content);
    }
    if (["accent-color", "og:accent-color"].includes(name) && isValidHexColor(content) && !branding.accentColor) {
      branding.accentColor = normalizeHexColor(content);
    }
    if (name === "og:image" && !ogImage) ogImage = resolveUrl(baseUrl, content);
    if (/\bicon\b/i.test(attribute("rel")) && !branding.logoUrl) {
      branding.logoUrl = resolveUrl(baseUrl, attribute("href"));
    }
  }
  branding.logoUrl ||= ogImage;
  return branding;
}
