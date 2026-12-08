export const TRANSLATION_ENABLED = import.meta.env.VITE_ENABLE_TRANSLATION !== "false";

export async function translatePollText(text, targetLanguage, signal) {
  const normalizedText = String(text ?? "").trim();
  if (!normalizedText) return "";

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 5000);
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });

  try {
    const response = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "translate", text: normalizedText, targetLanguage }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Translation unavailable.");
    const data = await response.json();
    const translated = typeof data?.translatedText === "string" ? data.translatedText.trim() : "";
    if (!translated) throw new Error("Translation unavailable.");
    return translated;
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error("Translation timed out.");
      timeoutError.code = "TRANSLATION_TIMEOUT";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
