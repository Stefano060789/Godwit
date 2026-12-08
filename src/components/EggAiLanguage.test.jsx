// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import EggAiAssistant from "./EggAiAssistant";
import en from "../i18n/locales/en.json";
import de from "../i18n/locales/de.json";
import italian from "../i18n/locales/it.json";
import sl from "../i18n/locales/sl.json";

vi.mock("../lib/supabase", () => ({ supabase: {} }));

describe("Egg assistant language", () => {
  let host;
  let root;

  afterEach(async () => {
    if (root) await act(async () => root.unmount());
    host?.remove();
    vi.unstubAllGlobals();
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });

  it("updates the opening invitation and provider notice when the visitor changes language", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({
      lng: "en",
      fallbackLng: "en",
      resources: { en: { translation: en }, de: { translation: de }, it: { translation: italian }, sl: { translation: sl } },
      interpolation: { escapeValue: false }
    });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root.render(createElement(I18nextProvider, { i18n }, createElement(EggAiAssistant, {
      token: "example-egg",
      initialConfig: { enabled: true, goalKeys: [], feedbackTopics: [] }
    }))));
    for (const [code, invitation] of [
      ["en", "What can I help you find or do today?"],
      ["de", "Was möchten Sie heute erfahren oder unternehmen?"],
      ["it", "Cosa posso aiutarti a trovare o fare oggi?"],
      ["sl", "Kaj bi danes rad izvedel ali počel?"]
    ]) {
      await act(async () => i18n.changeLanguage(code));
      expect(host.textContent).toContain(invitation);
      expect(host.querySelector(".qr-portal-ai-privacy-note summary").textContent).toBe(i18n.t("eggAi.privacySummary"));
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
