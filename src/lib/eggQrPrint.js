import QRCode from "qrcode";
import godwitMark from "../assets/godwit-mark.svg";
import { getBrandSurfaceColor, getReadableBrandColor } from "./pollBranding";

export const EGG_PRINT_FORMATS = {
  a4: { label: "A4", width: 210, height: 297 },
  a5: { label: "A5", width: 148, height: 210 },
  a6: { label: "A6", width: 105, height: 148 },
  a3: { label: "A3", width: 297, height: 420 },
  letter: { label: "Letter", width: 215.9, height: 279.4 },
  postcard: { label: "Postcard", width: 127, height: 177.8 },
  beerHolder: { label: "Coaster", width: 101.6, height: 101.6 },
  ticket: { label: "Ticket", width: 88.9, height: 203.2 }
};

const escape = (value) => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

const DEFAULT_EGG_FILL = "#fffdf7";
const DEFAULT_EGG_STROKE = "#ba985f";
const DEFAULT_CAPTION_COLOR = "#284542";
const DEFAULT_FOOTER_COLOR = "#725326";
const DEFAULT_QR_DARK = "#102e2b";

function isPublicHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Normalizes the optional workspace branding used for printed QR/NFC artwork.
// Returns null when no usable branding was supplied so the default artwork stays unchanged.
export function normalizePrintBranding(branding) {
  if (!branding || typeof branding !== "object") return null;
  const brandName = typeof branding.brandName === "string" ? branding.brandName.trim() : "";
  const logoUrl = isPublicHttpsUrl(branding.logoUrl) ? branding.logoUrl.trim() : "";
  const primaryColor = typeof branding.primaryColor === "string" ? branding.primaryColor.trim() : "";
  const accentColor = typeof branding.accentColor === "string" ? branding.accentColor.trim() : "";
  if (!brandName && !logoUrl && !primaryColor && !accentColor) return null;
  return { brandName, logoUrl, primaryColor, accentColor };
}

export function eggPrintDimensions(format) {
  const paper = EGG_PRINT_FORMATS[format] || EGG_PRINT_FORMATS.a4;
  const width = Math.floor(Math.min(paper.width - 16, (paper.height - 16) * 400 / 480));
  return { ...paper, artworkWidth: width, artworkHeight: width * 1.2, qrWidth: width * .75 };
}

export async function createEggQrArtwork(url, { caption, logoDataUrl, branding } = {}) {
  const brand = normalizePrintBranding(branding);
  const qrDark = brand?.primaryColor ? getReadableBrandColor(brand.primaryColor, DEFAULT_QR_DARK) : DEFAULT_QR_DARK;
  const qr = await QRCode.toString(url, { type: "svg", margin: 4, errorCorrectionLevel: "M", color: { dark: qrDark, light: "#ffffff" } });
  const qrData = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`;

  if (!brand) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1440" viewBox="0 0 400 480">
    <path d="M200 8C90 8 8 110 8 260C8 400 80 472 200 472C320 472 392 400 392 260C392 110 310 8 200 8Z" fill="${DEFAULT_EGG_FILL}" stroke="${DEFAULT_EGG_STROKE}" stroke-width="2"/>
    <image href="${escape(logoDataUrl)}" x="171" y="15" width="58" height="58"/>
    <image href="${escape(qrData)}" x="50" y="115" width="300" height="300"/>
    <text x="200" y="432" text-anchor="middle" fill="${DEFAULT_CAPTION_COLOR}" font-family="Arial,sans-serif" font-size="18" font-weight="700">${escape(caption)}</text>
    <text x="200" y="454" text-anchor="middle" fill="${DEFAULT_FOOTER_COLOR}" font-family="Arial,sans-serif" font-size="13" font-weight="700">hellogodwit.com</text>
  </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const eggFill = brand.primaryColor ? getBrandSurfaceColor(brand.primaryColor) : DEFAULT_EGG_FILL;
  const eggStroke = brand.accentColor ? getReadableBrandColor(brand.accentColor, DEFAULT_EGG_STROKE) : DEFAULT_EGG_STROKE;
  const captionColor = brand.primaryColor ? getReadableBrandColor(brand.primaryColor, DEFAULT_CAPTION_COLOR) : DEFAULT_CAPTION_COLOR;
  const footerColor = brand.accentColor ? getReadableBrandColor(brand.accentColor, DEFAULT_FOOTER_COLOR) : DEFAULT_FOOTER_COLOR;
  const brandLine = brand.brandName
    ? `<text x="200" y="424" text-anchor="middle" fill="${captionColor}" font-family="Arial,sans-serif" font-size="18" font-weight="700">${escape(brand.brandName)}</text>`
    : "";
  const captionLine = brand.brandName
    ? `<text x="200" y="444" text-anchor="middle" fill="${captionColor}" font-family="Arial,sans-serif" font-size="13">${escape(caption)}</text>`
    : `<text x="200" y="432" text-anchor="middle" fill="${captionColor}" font-family="Arial,sans-serif" font-size="18" font-weight="700">${escape(caption)}</text>`;
  const footerY = brand.brandName ? 462 : 454;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1440" viewBox="0 0 400 480">
    <path d="M200 8C90 8 8 110 8 260C8 400 80 472 200 472C320 472 392 400 392 260C392 110 310 8 200 8Z" fill="${eggFill}" stroke="${eggStroke}" stroke-width="2"/>
    <image href="${escape(logoDataUrl)}" x="171" y="15" width="58" height="58"/>
    <image href="${escape(qrData)}" x="50" y="115" width="300" height="300"/>
    ${brandLine}
    ${captionLine}
    <text x="200" y="${footerY}" text-anchor="middle" fill="${footerColor}" font-family="Arial,sans-serif" font-size="13" font-weight="700">hellogodwit.com</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function loadEggQrArtwork(url, caption, branding = null) {
  const brand = normalizePrintBranding(branding);
  const logoDataUrl = brand?.logoUrl
    ? await loadBrandLogo(brand.logoUrl).catch(() => loadLogo())
    : await loadLogo();
  return createEggQrArtwork(url, { caption, logoDataUrl, branding: brand });
}

async function loadBrandLogo(logoUrl) {
  const result = await fetch(logoUrl);
  if (!result.ok) throw new Error("Unable to load the business logo.");
  const blob = await result.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read the business logo."));
    reader.readAsDataURL(blob);
  });
}

async function loadLogo() {
  const result = await fetch(godwitMark);
  if (!result.ok) throw new Error("Unable to load Godwit bird mark.");
  const blob = await result.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read Godwit logo."));
    reader.readAsDataURL(blob);
  });
}

export async function downloadEggQr(url, name, caption, branding = null) {
  const artwork = await loadEggQrArtwork(url, caption, branding);
  const image = new Image();
  image.src = artwork;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1440;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("QR image export is unavailable.");
  context.drawImage(image, 0, 0);
  const link = document.createElement("a");
  link.download = `${String(name || "egg").replace(/[^a-z0-9-]+/gi, "-").toLowerCase()}-qr.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function eggPrintDocument({ t, returnUrl, format }) {
  const text = (key, fallback) => escape(t(`admin.engagement.campaigns.${key}`, { defaultValue: fallback }));
  const options = Object.entries(EGG_PRINT_FORMATS).map(([key, paper]) =>
    `<option value="${key}"${key === format ? " selected" : ""}>${paper.label} · ${paper.width} × ${paper.height} mm</option>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>${text("printTitle", "Print your Egg QR")}</title>
    <style id="paper-style"></style>
    <style>
      *{box-sizing:border-box}body{margin:0;padding:24px;background:#edf2f0;color:#284542;font:14px Arial,sans-serif}
      .print-layout{max-width:1000px;margin:auto;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px;align-items:start}
      .print-preview{min-width:0;background:#fff;border:1px solid #d5dfda;border-radius:20px;padding:20px}
      .poster{display:block;width:100%;max-width:430px;height:auto;margin:auto}
      .print-controls{position:sticky;top:24px;background:#fff;border:1px solid #d5dfda;border-radius:16px;padding:20px}
      h1{font-size:20px;margin:0 0 12px}p{line-height:1.5}label{display:grid;gap:8px;font-weight:700}
      select,button,a{font:inherit;min-height:44px;border-radius:9px}select{width:100%;padding:8px;border:1px solid #9db5ad;background:white;color:#284542}
      .dimensions{background:#edf4f1;padding:12px;border-radius:9px;line-height:1.7;margin:16px 0}
      button,a{display:flex;align-items:center;justify-content:center;width:100%;padding:10px;text-decoration:none}
      button{border:0;background:#176f68;color:#fff;font-weight:700;cursor:pointer}button:disabled{opacity:.5;cursor:wait}a{margin-top:8px;color:#284542;border:1px solid #cbd7d1}
      .branding-link{margin-top:12px;padding:12px;background:#f0f7f5;border:1px solid #c8e6e0;border-radius:9px;text-align:center}
      .branding-link a{color:#0f766e;font-weight:700;text-decoration:underline;padding:0;min-height:auto;width:auto;display:inline}
      .branding-link a:hover{color:#0a5d55}
      #print-status{font-size:13px}#print-status[role=alert]{color:#a33b32}
      @media(max-width:640px){body{padding:12px}.print-layout{grid-template-columns:minmax(0,1fr);gap:12px}.print-controls{position:static;grid-row:1;padding:16px}.print-preview{padding:12px}.dimensions{margin:10px 0}}
      @media print{body{padding:0;background:white}.print-layout{display:block;max-width:none}.print-controls{display:none!important}.print-preview{padding:0;border:0;border-radius:0;background:none}.poster{max-width:none;margin:auto;break-inside:avoid}}
    </style></head><body><main class="print-layout">
      <section class="print-preview" aria-label="${text("printPreview", "Print preview")}"><img id="qr-artwork" class="poster" alt="${text("printPreview", "Print preview")}" /></section>
      <section class="print-controls"><h1>${text("printTitle", "Print your Egg QR")}</h1>
        <label>${text("paperSize", "Paper size")}<select id="paper-size">${options}</select></label>
        <div class="dimensions"><div>${text("artworkSize", "Printed Egg")}: <strong id="artwork-size"></strong></div><div>${text("qrSize", "QR area (including quiet zone)")}: <strong id="qr-size"></strong></div></div>
        <p>${text("printScale", "Print at 100% / actual size. Turn off browser headers and footers. Dimensions include the QR's white quiet zone.")}</p>
        <button id="print-button" type="button" disabled>${text("printAction", "Choose printer")}</button>
        <a href="${escape(returnUrl)}">${text("returnToDashboard", "Back to Godwit")}</a>
        <div class="branding-link">
                  <a href="/admin?tab=your-business" target="_blank" rel="noopener noreferrer">${text("brandingSettingsLink", "Change logo & colors in Branding settings")}</a>
        </div>
        <p id="print-status" role="status">${text("preparingQr", "Preparing the QR code...")}</p>
      </section></main></body></html>`;
}

export function openEggQrPrint({ url, format, t, returnUrl, branding = null }) {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error(t("admin.engagement.campaigns.popupBlocked", { defaultValue: "Allow pop-ups to open the print preview." }));
  popup.document.write(eggPrintDocument({ t, returnUrl, format }));
  popup.document.close();
  const doc = popup.document;
  const select = doc.getElementById("paper-size");
  const updateSize = () => {
    const paper = eggPrintDimensions(select.value);
    doc.getElementById("paper-style").textContent = `@page{size:${paper.width}mm ${paper.height}mm;margin:8mm}@media print{#qr-artwork{width:${paper.artworkWidth}mm;height:${paper.artworkHeight}mm}}`;
    doc.getElementById("artwork-size").textContent = `${paper.artworkWidth} × ${paper.artworkHeight.toFixed(1)} mm`;
    doc.getElementById("qr-size").textContent = `${paper.qrWidth.toFixed(1)} × ${paper.qrWidth.toFixed(1)} mm`;
  };
  updateSize();
  select.addEventListener("change", updateSize);
  doc.getElementById("print-button").addEventListener("click", () => { popup.focus(); popup.print(); });
  const image = doc.getElementById("qr-artwork");
  const status = doc.getElementById("print-status");
  return loadEggQrArtwork(url, t("admin.engagement.campaigns.scanToView"), branding).then(async artwork => {
    image.src = artwork;
    await image.decode();
    doc.getElementById("print-button").disabled = false;
    status.textContent = t("admin.engagement.campaigns.qrReady", { defaultValue: "QR code ready. Choose a printer to print." });
  }).catch(error => {
    status.setAttribute("role", "alert");
    status.textContent = t("admin.engagement.campaigns.qrLoadError", { defaultValue: "The QR artwork could not be loaded. Close this page and try again." });
    throw error;
  });
}
