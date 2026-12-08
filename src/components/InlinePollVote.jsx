import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabase";
import { isPollClosed } from "../lib/pollMeta";
import { getContrastingTextColor } from "../lib/pollBranding";
import { TRANSLATION_ENABLED, translatePollText } from "../lib/pollTranslation";

export function hasOptionalPollExtras(poll) {
  return Boolean(poll.allow_organizer_messages === true
    || poll.raffle_enabled === true
    || (poll.email_benefit_type && poll.email_benefit_type !== "none")
    || (poll.review_benefit_type && poll.review_benefit_type !== "none"));
}

// Renders one "poll" QR-campaign item directly inline in the QR menu: the question and its
// answer options are shown open, right there, so a voter can answer without clicking through to
// a separate page. Optional follow-up features remain available on the full poll when configured.
export default function InlinePollVote({ item, branding, preview = false, onSubmitted, showGodwitLink = true }) {
  const { t, i18n } = useTranslation();
  const [poll, setPoll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [freeText, setFreeText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [translation, setTranslation] = useState(null);
  const translations = useRef(new Map());
  const pageOpenedAtRef = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;

    async function loadPoll() {
      const { data, error } = await supabase
        .rpc("get_public_poll", { target_poll_id: Number(item.poll_id) })
        .single();
      if (cancelled) return;
      if (!error && data) setPoll(data);
      setLoading(false);
    }

    loadPoll();
    if (localStorage.getItem(`voted_${item.poll_id}`)) setSubmitted(true);

    return () => {
      cancelled = true;
    };
  }, [item.poll_id]);

  const language = i18n.resolvedLanguage || i18n.language || "en";
  const translationKey = poll && Array.isArray(poll.answers)
    ? JSON.stringify([poll.question, poll.answers, language])
    : "";
  useEffect(() => {
    if (!translationKey || !TRANSLATION_ENABLED) return;
    const cached = translations.current.get(translationKey);
    if (cached) {
      setTranslation(cached);
      return;
    }

    const controller = new AbortController();
    const [question, answers, targetLanguage] = JSON.parse(translationKey);
    Promise.all([question, ...answers].map((text) => translatePollText(text, targetLanguage, controller.signal)))
      .then(([translatedQuestion, ...translatedAnswers]) => {
        if (controller.signal.aborted) return;
        const result = { key: translationKey, question: translatedQuestion, answers: translatedAnswers };
        translations.current.set(translationKey, result);
        setTranslation(result);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        controller.abort();
        console.error("Unable to translate poll content:", error);
        setTranslation({ key: translationKey, error: true });
      });
    return () => controller.abort();
  }, [translationKey]);

  const isMultiple = Boolean(poll?.multiple_choice ?? poll?.allow_multiple);

  function toggleAnswer(answer) {
    setSelected((current) => {
      if (isMultiple) {
        return current.includes(answer) ? current.filter((existing) => existing !== answer) : [...current, answer];
      }
      return [answer];
    });
  }

  async function handleSubmit() {
    const answersToSubmit = [...selected, ...(freeText.trim() ? [freeText.trim()] : [])];
    // Same light bot friction as the full vote page: a submission faster than a human could
    // plausibly read the question and pick an answer is silently dropped.
    if (answersToSubmit.length === 0 || submitting || Date.now() - pageOpenedAtRef.current < 800) return;

    setSubmitting(true);
    setSubmitError("");
    const {
      data: { user }
    } = await supabase.auth.getUser();

    const rows = answersToSubmit.map((answer) => ({
      poll_id: item.poll_id,
      answer,
      user_id: user?.id || null,
      campaign_id: item.campaign_id || null,
      trial_session_id: item.trial_session_id || null
    }));

    const { error } = await supabase.from("votes").insert(rows);
    setSubmitting(false);

    if (error) {
      if (error.code === "23505") {
        setDuplicate(true);
        setSubmitted(true);
        return;
      }
      console.error(error);
      setSubmitError(
        /trial|egg session/i.test(error.message || "")
          ? t("vote.trialPaused", { defaultValue: "This Egg is no longer accepting new responses. Please contact the business directly." })
          : t("vote.submitError", { defaultValue: "Your response could not be submitted. Please try again." })
      );
      return;
    }

    if (!user) localStorage.setItem(`voted_${item.poll_id}`, "true");
    setSubmitted(true);
    onSubmitted?.({ pollId: Number(item.poll_id), question: poll.question, answers: [...selected] });
  }

  if (loading) {
    return (
      <div className="qr-portal-menu-item qr-portal-menu-poll" role="status">
        {t("vote.loading")}
      </div>
    );
  }

  if (!poll || !Array.isArray(poll.answers)) return null;

  const translationPending = TRANSLATION_ENABLED && translation?.key !== translationKey;
  if (translationPending) {
    return <div className="qr-portal-menu-item qr-portal-menu-poll" role="status">{t("vote.translating")}</div>;
  }
  const translationFailed = !TRANSLATION_ENABLED || translation?.error;
  const question = translationFailed ? poll.question : translation.question;
  const notice = translationFailed && <p role="status" className="qr-portal-poll-error">{t("vote.translationUnavailable", { defaultValue: "Translation is unavailable right now. Showing the original text instead." })}</p>;

  if (isPollClosed(poll)) {
    return (
      <div className="qr-portal-menu-item qr-portal-menu-poll" style={{ borderColor: branding.primaryColor }}>
        <span className="qr-portal-menu-item-title">{question}</span>
        {notice}
        <p className="qr-portal-poll-closed">{t("vote.closedInline", { defaultValue: "This poll is closed." })}</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="qr-portal-menu-item qr-portal-menu-poll qr-portal-poll-done" style={{ borderColor: branding.primaryColor }}>
        <span className="qr-portal-menu-item-title">{question}</span>
        {notice}
        <p className="qr-portal-poll-thanks">{duplicate ? t("vote.alreadyAnsweredInline") : t("vote.thanksInline")}</p>
        {showGodwitLink && <div className="qr-portal-learn">
          <p>{t("vote.learnFromGodwit")}</p>
          <Link to="/" className="qr-portal-learn-link">{t("vote.seeGodwitFeatures")}</Link>
        </div>}
      </div>
    );
  }

  const canSubmit = selected.length > 0 || Boolean(freeText.trim());

  return (
    <div className="qr-portal-menu-item qr-portal-menu-poll" style={{ borderColor: branding.primaryColor }}>
      <span className="qr-portal-menu-item-title">{question}</span>
      {notice}
      <p className="qr-portal-menu-item-body">{isMultiple
        ? t("vote.chooseMultiple")
        : t("vote.chooseOne")}</p>
      <div className="qr-portal-poll-answers">
        {poll.answers.map((answer, index) => (
          <label key={answer} className="qr-portal-poll-answer">
            <input
              type={isMultiple ? "checkbox" : "radio"}
              name={`qr-poll-${item.poll_id}`}
              checked={selected.includes(answer)}
              onChange={() => toggleAnswer(answer)}
            />
            <span>{translationFailed ? answer : translation.answers[index]}</span>
          </label>
        ))}
      </div>
      {poll.allow_user_answers && (
        <input
          type="text"
          value={freeText}
          onChange={(event) => setFreeText(event.target.value)}
          placeholder={t("vote.typeYourAnswer")}
          maxLength={200}
          className="qr-portal-poll-freetext"
        />
      )}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit || submitting}
        className="qr-portal-menu-item-cta qr-portal-poll-submit"
        style={{ backgroundColor: branding.primaryColor, color: getContrastingTextColor(branding.primaryColor) }}
      >
        {submitting ? t("vote.submitting", { defaultValue: "Submitting..." }) : t("vote.submitVote")}
      </button>
      {submitError && <p className="qr-portal-poll-error" role="alert">{submitError}</p>}
      {hasOptionalPollExtras(poll) && (
        <Link to={`/vote/${item.poll_id}?campaign=${item.campaign_id}&trialSessionId=${item.trial_session_id || ""}${preview ? "&preview=1" : ""}`} className="qr-portal-poll-more">
          {t("vote.moreWaysToRespond", { defaultValue: "Optional ways to respond" })} →
        </Link>
      )}
    </div>
  );
}
