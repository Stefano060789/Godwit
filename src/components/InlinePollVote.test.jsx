// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InlinePollVote, { hasOptionalPollExtras } from "./InlinePollVote";
import { supabase } from "../lib/supabase";
import en from "../i18n/locales/en.json";

const language = vi.hoisted(() => ({ value: "en" }));
vi.mock("../lib/supabase", () => ({
  supabase: { rpc: vi.fn(), from: vi.fn(), auth: { getUser: vi.fn() } }
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: language.value },
    t: (key, options = {}) => key.split(".").reduce((value, part) => value?.[part], en) || options.defaultValue || key
  })
}));

describe("optional poll response options", () => {
  it("does not offer a separate page for a standard poll", () => {
    expect(hasOptionalPollExtras({})).toBe(false);
    expect(hasOptionalPollExtras({ email_benefit_type: "none", review_benefit_type: "none" })).toBe(false);
  });

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const item = { poll_id: 91, campaign_id: 42, trial_session_id: "synthetic" };
  const branding = { primaryColor: "#31565d" };
  let host;
  let root;

  describe("inline poll translation", () => {
    beforeEach(() => {
      globalThis.IS_REACT_ACT_ENVIRONMENT = true;
      language.value = "en";
      localStorage.clear();
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      supabase.rpc.mockReturnValue({ single: async () => ({ data: {
        question: "Cosa possiamo migliorare?", answers: ["Colazione", "Camere"], allow_user_answers: true
      }, error: null }) });
      supabase.auth.getUser.mockResolvedValue({ data: { user: null } });
      supabase.from.mockReturnValue({ insert: vi.fn().mockResolvedValue({ error: null }) });
    });

    afterEach(async () => {
      await act(async () => root.unmount());
      host.remove();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      vi.clearAllMocks();
      delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    });

    it("translates published content while saving and sharing original selected values", async () => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(0);
      const fetchMock = vi.fn(async (_url, options) => {
        const body = JSON.parse(options.body);
        const translations = { "Cosa possiamo migliorare?": "What could we improve?", Colazione: "Breakfast", Camere: "Rooms" };
        return json({ translatedText: translations[body.text] });
      });
      vi.stubGlobal("fetch", fetchMock);
      const onSubmitted = vi.fn();
      await act(async () => root.render(createElement(InlinePollVote, { item, branding, onSubmitted, showGodwitLink: false })));
      expect(host.textContent).toContain("What could we improve?");
      expect(host.textContent).toContain("Breakfast");
      const freeText = host.querySelector('input[type="text"]');
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(freeText, "Visitor private text");
        freeText.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(fetchMock).toHaveBeenCalledTimes(3);
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(freeText, "");
        freeText.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await act(async () => host.querySelector('input[type="radio"]').click());
      clock.mockReturnValue(1000);
      await act(async () => host.querySelector("button").click());
      expect(supabase.from.mock.results[0].value.insert).toHaveBeenCalledWith([expect.objectContaining({ answer: "Colazione", poll_id: 91 })]);
      expect(onSubmitted).toHaveBeenCalledWith(expect.objectContaining({ answers: ["Colazione"] }));
      expect(fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body))).toEqual([
        expect.objectContaining({ text: "Cosa possiamo migliorare?", targetLanguage: "en" }),
        expect.objectContaining({ text: "Colazione", targetLanguage: "en" }),
        expect.objectContaining({ text: "Camere", targetLanguage: "en" })
      ]);
    });

    it("shows a clear error with original text if translation fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubGlobal("fetch", vi.fn(async () => json({}, 503)));
      await act(async () => root.render(createElement(InlinePollVote, { item, branding, showGodwitLink: false })));
      expect(host.textContent).toContain("Translation is unavailable");
      expect(host.textContent).toContain("Cosa possiamo migliorare?");
      expect(host.textContent).toContain("Colazione");
    });

    it("ignores an old translation after the selected language changes", async () => {
      const pending = [];
      vi.stubGlobal("fetch", vi.fn((_url, options) => {
        const body = JSON.parse(options.body);
        if (body.targetLanguage === "en") return new Promise((resolve) => pending.push(resolve));
        return Promise.resolve(json({ translatedText: `Deutsch: ${body.text}` }));
      }));
      const component = () => createElement(InlinePollVote, { item, branding, showGodwitLink: false });
      await act(async () => root.render(component()));
      language.value = "de";
      await act(async () => root.render(component()));
      expect(host.textContent).toContain("Deutsch: Cosa possiamo migliorare?");
      await act(async () => pending.forEach((resolve) => resolve(json({ translatedText: "Old English" }))));
      expect(host.textContent).toContain("Deutsch: Cosa possiamo migliorare?");
      expect(host.textContent).not.toContain("Old English");
    });
  });

  it("keeps the separate page available when optional extras are configured", () => {
    expect(hasOptionalPollExtras({ allow_organizer_messages: true })).toBe(true);
    expect(hasOptionalPollExtras({ raffle_enabled: true })).toBe(true);
    expect(hasOptionalPollExtras({ email_benefit_type: "discount" })).toBe(true);
    expect(hasOptionalPollExtras({ review_benefit_type: "review" })).toBe(true);
  });
});
