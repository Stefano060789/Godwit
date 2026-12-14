import { useEffect, useState } from "react";
import { BUSINESS_TYPES } from "../lib/personas";
import { saveWorkspaceBusinessType, saveWorkspaceBranding } from "../lib/workspaceProfile";

function initialBusinessName(name) {
  return ["", "My workspace"].includes(String(name || "").trim()) ? "" : name;
}

const BRANDING_TEMPLATES = [
  { id: "hospitality", name: "Hospitality", description: "Warm teal & gold for restaurants, cafés, hotels", primaryColor: "#0f766e", accentColor: "#dfba73" },
  { id: "retail", name: "Retail", description: "Clean blue & charcoal for shops, boutiques", primaryColor: "#2563eb", accentColor: "#1e293b" },
  { id: "events", name: "Events", description: "Vibrant coral & navy for venues, festivals", primaryColor: "#e67e22", accentColor: "#1a252f" },
  { id: "wellness", name: "Wellness", description: "Calm sage & cream for spas, studios, clinics", primaryColor: "#4a7c59", accentColor: "#f5f0e1" },
  { id: "creative", name: "Creative", description: "Bold purple & amber for studios, galleries", primaryColor: "#7c3aed", accentColor: "#f59e0b" },
  { id: "professional", name: "Professional", description: "Trustworthy navy & slate for services, offices", primaryColor: "#1e3a5f", accentColor: "#64748b" },
  { id: "godwit", name: "Godwit Default", description: "Original Godwit teal & dark teal", primaryColor: "#0f766e", accentColor: "#172b2b" }
];

export default function BusinessProfile({ workspaceId, companyName = "", businessType, businessDescription = "", canManage, canManageBranding, onSaved, onBrandingSaved, workspaceProfile, t }) {
  const [businessName, setBusinessName] = useState(initialBusinessName(companyName));
  const [selectedType, setSelectedType] = useState(businessType || "");
  const [customDescription, setCustomDescription] = useState(businessDescription);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  // Branding state
  const [branding, setBranding] = useState(() => ({
    logoUrl: workspaceProfile?.logoUrl || "",
    primaryColor: workspaceProfile?.primaryColor || "#0f766e",
    accentColor: workspaceProfile?.accentColor || "#172b2b"
  }));
  const [discoveredBranding, setDiscoveredBranding] = useState(null);
  const [brandingBusy, setBrandingBusy] = useState(false);
  const [brandingStatus, setBrandingStatus] = useState({ key: "", message: "", isError: false });

  useEffect(() => {
    setBusinessName(initialBusinessName(companyName));
    setSelectedType(businessType || "");
    setCustomDescription(businessDescription || "");
  }, [companyName, businessType, businessDescription, workspaceId]);

  useEffect(() => setMessage(""), [workspaceId]);

  useEffect(() => {
    setBranding({
      logoUrl: workspaceProfile?.logoUrl || "",
      primaryColor: workspaceProfile?.primaryColor || "#0f766e",
      accentColor: workspaceProfile?.accentColor || "#172b2b"
    });
    setDiscoveredBranding(null);
  }, [workspaceId, workspaceProfile?.logoUrl, workspaceProfile?.primaryColor, workspaceProfile?.accentColor]);

  async function submit(event) {
    event.preventDefault();
    if (!workspaceId || !canManage || saving || !selectedType) return;
    if (!businessName.trim()) {
      setIsError(true);
      setMessage(t("admin.businessProfile.nameRequired", { defaultValue: "Enter your business name." }));
      return;
    }
    if (selectedType === "other" && !customDescription.trim()) {
      setIsError(true);
      setMessage(t("admin.businessProfile.otherRequired", { defaultValue: "Describe your business or organisation." }));
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const profile = await saveWorkspaceBusinessType(
        workspaceId,
        selectedType,
        selectedType === "other" ? customDescription : "",
        businessName
      );
      onSaved(profile);
      setIsError(false);
      setMessage(t("admin.businessProfile.saved", { defaultValue: "Business type saved." }));
    } catch (error) {
      setIsError(true);
      setMessage(error.message || t("admin.businessProfile.error", { defaultValue: "Could not save your business type." }));
    } finally {
      setSaving(false);
    }
  }

  async function saveBranding(event) {
    event.preventDefault();
    if (!workspaceId || !canManageBranding || brandingBusy) return;
    setBrandingBusy(true);
    setBrandingStatus({ key: "branding", message: t("admin.businessData.savingBranding", { defaultValue: "Saving branding..." }), isError: false });
    try {
      const saved = await saveWorkspaceBranding(workspaceId, {
        logoUrl: branding.logoUrl || null,
        primaryColor: branding.primaryColor,
        accentColor: branding.accentColor
      });
      if (onBrandingSaved) onBrandingSaved(saved);
      setBrandingStatus({ key: "branding", message: t("admin.businessData.saved", { defaultValue: "Business information updated." }), isError: false });
    } catch (error) {
      setBrandingStatus({ key: "branding", message: error.message || t("admin.businessData.error", { defaultValue: "Could not update business information." }), isError: true });
    } finally {
      setBrandingBusy(false);
    }
  }

  function applyTemplate(template) {
    setBranding(prev => ({ ...prev, primaryColor: template.primaryColor, accentColor: template.accentColor }));
  }

  function applyDiscovered() {
    setBranding(prev => ({
      logoUrl: discoveredBranding.logoUrl || prev.logoUrl,
      primaryColor: discoveredBranding.primaryColor || prev.primaryColor,
      accentColor: discoveredBranding.accentColor || prev.accentColor
    }));
    setDiscoveredBranding(null);
  }

  return (
    <section className="business-profile hub-page" aria-labelledby="business-profile-title">
      <header className="hub-page-heading">
        <p className="goal-eyebrow">{t("admin.hub.yourBusiness", { defaultValue: "Your Business" })}</p>
        <h2 id="business-profile-title">{t("admin.businessProfile.title", { defaultValue: "Tell Godwit about your business" })}</h2>
        <p>{t("admin.businessProfile.description", { defaultValue: "Choose the closest fit so Godwit can tailor customer guidance and goal-based Eggs to your business." })}</p>
      </header>
      {!workspaceId ? <p className="hub-notice">{t("admin.businessProfile.selectWorkspace", { defaultValue: "Select a workspace first." })}</p>
        : !canManage ? <p className="hub-notice">{t("admin.businessProfile.managerOnly", { defaultValue: "A workspace owner or editor can update this profile." })}</p>
          : <>
            <form onSubmit={submit}>
              <label className="business-profile-custom">
                {t("admin.businessProfile.nameLabel", { defaultValue: "Business name" })}
                <input
                  type="text"
                  required
                  maxLength={120}
                  disabled={saving}
                  value={businessName}
                  onChange={(event) => {
                    setBusinessName(event.target.value);
                    setMessage("");
                  }}
                  placeholder={t("admin.businessProfile.namePlaceholder", { defaultValue: "For example: The Green Garden Cafe" })}
                />
              </label>
              <fieldset className="business-profile-options" disabled={saving}>
                <legend className="goal-multi-hint">{t("admin.businessProfile.choose", { defaultValue: "What kind of business or place is this?" })}</legend>
                <div className="business-profile-grid">
                  {BUSINESS_TYPES.map((business) => <label key={business.key} className={selectedType === business.key ? "business-profile-choice is-selected" : "business-profile-choice"}>
                    <input
                      type="radio"
                      name="businessType"
                      value={business.key}
                      checked={selectedType === business.key}
                      onChange={() => {
                        setSelectedType(business.key);
                        setMessage("");
                      }}
                    />
                    <span>
                      <strong>{t(`admin.businessProfile.types.${business.key}.title`, { defaultValue: business.label })}</strong>
                      <span>{t(`admin.businessProfile.types.${business.key}.description`, { defaultValue: business.description })}</span>
                    </span>
                  </label>)}
                </div>
                {selectedType === "other" && <label className="business-profile-custom">
                  {t("admin.businessProfile.otherLabel", { defaultValue: "Describe your business or organisation" })}
                  <textarea
                    required
                    maxLength={500}
                    rows={3}
                    value={customDescription}
                    onChange={(event) => {
                      setCustomDescription(event.target.value);
                      setMessage("");
                    }}
                    placeholder={t("admin.businessProfile.otherPlaceholder", { defaultValue: "For example: a fitness studio, clinic, or local nonprofit." })}
                  />
                </label>}
              </fieldset>
              <button type="submit" className="goal-primary-action" disabled={saving || !businessName.trim() || !selectedType || (businessName.trim() === companyName && selectedType === businessType && (selectedType !== "other" || customDescription === businessDescription))}>
                {saving
                  ? t("admin.businessProfile.saving", { defaultValue: "Saving..." })
                  : t("admin.businessProfile.save", { defaultValue: "Save business profile" })}
              </button>
              {message && <p className={isError ? "hub-error" : "hub-caption"} role={isError ? "alert" : "status"}>{message}</p>}
            </form>

            {canManageBranding && (
              <section className="business-data-form" aria-labelledby="branding-title">
                <h3 id="branding-title">{t("admin.businessData.branding", { defaultValue: "Branding" })}</h3>
                <p>{t("admin.businessData.brandingDescription", { defaultValue: "Your logo and colors appear on visitor Eggs and printed QR codes. Discovered branding from website imports is shown below — apply it or set your own." })}</p>
                <div className="business-data-branding-explanation">
                  <details>
                    <summary>{t("admin.businessData.colorExplanationTitle", { defaultValue: "What do the colors control?" })}</summary>
                    <div className="business-data-color-explanation">
                      <div className="business-data-color-item">
                        <span className="color-swatch" style={{ background: branding.primaryColor }} />
                        <div>
                          <strong>{t("admin.businessData.primaryColor", { defaultValue: "Primary color" })}</strong>
                          <p>{t("admin.businessData.primaryColorExplanation", { defaultValue: "Your main brand color. Used for the Egg background, primary buttons, links, and key UI elements in the digital Egg that visitors interact with. This is the color people will associate most with your brand." })}</p>
                        </div>
                      </div>
                      <div className="business-data-color-item">
                        <span className="color-swatch" style={{ background: branding.accentColor }} />
                        <div>
                          <strong>{t("admin.businessData.accentColor", { defaultValue: "Accent color" })}</strong>
                          <p>{t("admin.businessData.accentColorExplanation", { defaultValue: "A secondary color for contrast and highlights. Used for the Egg border, secondary buttons, focus states, and decorative accents in the digital Egg. Choose a color that complements your primary color." })}</p>
                        </div>
                      </div>
                      <p style={{ marginTop: 12, fontSize: 13, color: "#666" }}>{t("admin.businessData.printColorNote", { defaultValue: "Note: Printed QR codes are always black on white for maximum scan reliability. Your logo appears centered in the QR code. The two custom text lines at the bottom use neutral gray." })}</p>
                    </div>
                  </details>
                </div>
                <div className="business-data-branding-templates">
                  <label>{t("admin.businessData.brandingTemplate", { defaultValue: "Quick-start template" })}</label>
                  <select
                    value=""
                    onChange={(event) => {
                      const template = BRANDING_TEMPLATES.find(t => t.id === event.target.value);
                      if (template) {
                        applyTemplate(template);
                      }
                      event.target.value = "";
                    }}
                  >
                    <option value="" disabled selected>{t("admin.businessData.chooseTemplate", { defaultValue: "Choose a template..." })}</option>
                    {BRANDING_TEMPLATES.map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name} — {template.description}
                      </option>
                    ))}
                  </select>
                  <p>{t("admin.businessData.templateHint", { defaultValue: "Templates set both colors at once. You can still adjust them individually after applying." })}</p>
                </div>
                {discoveredBranding && (
                  <div className="business-data-discovered-branding">
                    <p>{t("admin.businessData.discoveredBranding", { defaultValue: "Discovered from website import:" })}</p>
                    <div className="business-data-discovered-preview">
                      {discoveredBranding.logoUrl && <img src={discoveredBranding.logoUrl} alt="" style={{ maxHeight: 44, maxWidth: 160 }} />}
                      <div className="business-data-discovered-colors">
                        {discoveredBranding.primaryColor && <span className="color-swatch" style={{ background: discoveredBranding.primaryColor }} title={t("admin.businessData.primaryColor", { defaultValue: "Primary color" })} />}
                        {discoveredBranding.accentColor && <span className="color-swatch" style={{ background: discoveredBranding.accentColor }} title={t("admin.businessData.accentColor", { defaultValue: "Accent color" })} />}
                      </div>
                    </div>
                    <button className="goal-button" type="button" disabled={brandingBusy} onClick={applyDiscovered}>{t("admin.businessData.applyDiscovered", { defaultValue: "Apply discovered branding" })}</button>
                  </div>
                )}
                <form className="business-data-form" onSubmit={saveBranding}>
                  <label>{t("admin.businessData.logoUrl", { defaultValue: "Logo URL" })}
                    <input type="url" maxLength={500} placeholder="https://example.com/logo.png" value={branding.logoUrl} onChange={(event) => setBranding(prev => ({ ...prev, logoUrl: event.target.value }))} />
                  </label>
                  <p>{t("admin.businessData.logoUrlHint", { defaultValue: "HTTPS URL to your logo (PNG, SVG, WebP). Recommended: square, transparent background." })}</p>
                  <label>{t("admin.businessData.primaryColor", { defaultValue: "Primary color" })}
                    <input type="color" value={branding.primaryColor} onChange={(event) => setBranding(prev => ({ ...prev, primaryColor: event.target.value }))} />
                  </label>
                  <label>{t("admin.businessData.accentColor", { defaultValue: "Accent color" })}
                    <input type="color" value={branding.accentColor} onChange={(event) => setBranding(prev => ({ ...prev, accentColor: event.target.value }))} />
                  </label>
                  <button className="goal-button" type="submit" disabled={brandingBusy}>{t("admin.businessData.saveBranding", { defaultValue: "Save branding" })}</button>
                  {brandingStatus.key === "branding" && <p className="business-data-message" role={brandingStatus.isError ? "alert" : "status"}>{brandingStatus.message}</p>}
                </form>
              </section>
            )}
          </>
      }
    </section>
  );
}
