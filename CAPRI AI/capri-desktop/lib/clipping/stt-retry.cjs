/**
 * CAPRI // speech provider retry policy
 *
 * A transcription pass can fail for reasons that have nothing to do with the
 * audio: a relay answers 502 from its own upstream, a load balancer drops a
 * connection, a free bucket is briefly over its per-minute ceiling. Those clear
 * on their own in seconds, so retrying them is the difference between a full
 * transcript and a hole in the middle of the video.
 *
 * What must never happen is a retry storm against a provider that is genuinely
 * out of credit or rate limited: that spends the whole account's goodwill and
 * still fails. So this module is deliberately split in two:
 *
 *   - TRANSIENT (502/503/504, connection drops, timeouts): worth retrying with
 *     backoff. The request almost certainly never reached the model.
 *   - STICKY (401/402/403/404/413/422, plain 429): not worth retrying on the
 *     next thunk. The caller moves on to the next provider or key instead.
 *
 * `runWithRetry` walks an ordered list of thunks ("attempts"). Each thunk is one
 * distinct routable thing - a provider/key/model combination - so an attempt
 * that fails for a sticky reason is never repeated, while a transient failure
 * gets a bounded number of retries before that thunk is abandoned too.
 */
"use strict";

const DEFAULTS = {
  // Retries are per thunk, so a three-provider chain can make 3 x 3 calls.
  maxRetries: Number(process.env.CAPRI_STT_MAX_RETRIES ?? 3),
  baseDelayMs: Number(process.env.CAPRI_STT_RETRY_BASE_MS ?? 700),
  maxDelayMs: Number(process.env.CAPRI_STT_RETRY_MAX_MS ?? 12_000),
  // A whole pass gives up here rather than holding a speech chunk forever.
  deadlineMs: Number(process.env.CAPRI_STT_PASS_DEADLINE_MS ?? 240_000),
  // A rate-limited audio bucket refills on a rolling schedule, so waiting is
  // productive. These bound that wait: how many window waits one chunk may
  // absorb, and how long a single chunk may stay in the queue before the run
  // reports it as blocked rather than pretending it failed outright.
  budgetWaits: Number(process.env.CAPRI_STT_BUDGET_WAITS ?? 6),
  // No single pause may run longer than this. A 7-minute wait inside one request
  // would be killed by the client's HTTP library before it could answer.
  budgetWaitMs: Number(process.env.CAPRI_STT_BUDGET_WAIT_MS ?? 120_000),
  // The cap on one chunk's *total* queue time inside a single request. Node's
  // own HTTP client gives up on a response after 300s (UND_ERR_HEADERS_TIMEOUT,
  // measured at 306s), so a request that paused longer than that would be killed
  // on the wire and the chunk would come back as a lost one - exactly what this
  // queue prevents. Answering "queued" in good time and letting the caller
  // resend is the only shape that survives every client.
  budgetTotalMs: Number(process.env.CAPRI_STT_BUDGET_TOTAL_MS ?? 240_000),
};

/** Statuses that describe the relay, not the request. Retried with backoff. */
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/** Statuses where another immediate try would only waste quota. */
const STICKY_STATUS = new Set([400, 401, 402, 403, 404, 405, 413, 415, 422]);

/**
 * A limit that refills on a rolling clock: per minute, per hour, per second.
 * Waiting is productive for these.
 */
const ROLLING_WINDOW =
  /(?:per|\/)[-_ ]?(?:hour|hr|minute|min|second|sec)\b|hourly|\b(?:rpm|rph|ash)\b|try again in \d+(?:\.\d+)?\s*(?:m|s|sec|min)/i;

/**
 * A cap that only clears tomorrow (or next month). Waiting inside one request
 * cannot outlast it, so the caller should move to another provider instead.
 *
 * Note that `rpd`/`per day` appear *inside* Groq's hourly audio-seconds refusal
 * ("Rate limit reached for audio-seconds per hour (ASH) ... on requests per day
 * (RPD): Limit 14400, Used 14400"), so ROLLING_WINDOW must be tested first.
 * Doing it the other way round wrote off 64 speech regions of a live run as
 * permanently lost when the bucket was simply going to refill in minutes.
 */
const DEAD_CAP =
  /(daily|per[-_ ]?(?:day|month)\b|monthly|\b(?:rpd|tpd)\b|quota (?:exceeded|exhausted)|exceeded your current quota|insufficient[_ ]?quota|billing|credit balance|out of credit)/i;

/** True when the body describes a capped allowance rather than a slow-down. */
function quotaExhausted(text) {
  const s = String(text || "");
  if (ROLLING_WINDOW.test(s)) return false;
  return DEAD_CAP.test(s);
}

/**
 * Classify a failure. Accepts an Error, a fetch Response-ish object, or a plain
 * `{ status, body }`.
 */
function classify(err) {
  // A caller that has already exhausted its own internal key/model chain can say
  // so, and the retry budget is not spent re-walking it.
  if (err?.noRetry === true || err?.retryable === false) {
    return { kind: "sticky", status: Number(err?.status) || 0, reason: String(err?.reason || "already tried every key") };
  }

  const status = Number(
    err?.status ?? err?.statusCode ?? err?.response?.status ?? 0
  ) || 0;
  const text = String(err?.body ?? err?.message ?? err?.reason ?? "");
  const name = String(err?.name || "");

  if (status === 429) {
    // The provider's own published window is the strongest signal there is: a
    // budget object means "here is when room returns", which is a queue. This
    // also covers the case where the body is unhelpful but the headers are not.
    const published = Boolean(err?.budget && (err.budget.limitSeconds > 0 || err.budget.resetMs > 0));
    if (published || ROLLING_WINDOW.test(text)) {
      return { kind: "budget", status, reason: "rate limited" };
    }
    // An exhausted daily/monthly allowance is a dead end: an in-request wait
    // cannot outlast it, so the caller should try another provider instead.
    if (DEAD_CAP.test(text)) return { kind: "sticky", status, reason: "quota exhausted" };
    // Unknown 429 wording: assume a refilling window. Being wrong here costs one
    // bounded wait; being wrong the other way loses the audio outright.
    return { kind: "budget", status, reason: "rate limited" };
  }
  if (TRANSIENT_STATUS.has(status)) return { kind: "transient", status, reason: `http ${status}` };
  if (STICKY_STATUS.has(status)) return { kind: "sticky", status, reason: `http ${status}` };

  // No HTTP status at all: the request died on the wire.
  if (name === "AbortError" || name === "TimeoutError" || /abort|timed? ?out/i.test(text)) {
    return { kind: "transient", status, reason: "timed out" };
  }
  if (/ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed|network|other side closed/i.test(`${text} ${err?.code || ""}`)) {
    return { kind: "transient", status, reason: "connection lost" };
  }
  if (status >= 500) return { kind: "transient", status, reason: `http ${status}` };
  if (status >= 400) return { kind: "sticky", status, reason: `http ${status}` };

  // A provider that answers 200 with unusable JSON is a broken answer, not a
  // network fault, but asking once more is cheap and sometimes fixes it.
  if (/unreadable|invalid json|unexpected token|empty answer|no answer/i.test(text)) {
    return { kind: "transient", status, reason: "bad answer" };
  }
  return { kind: "sticky", status, reason: "failed" };
}

/** Full-jitter exponential backoff: base * 2^attempt, capped, with jitter. */
function backoffDelay(attempt, opts = {}) {
  const { baseDelayMs, maxDelayMs } = { ...DEFAULTS, ...opts };
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
  // Jitter downward only, so the cap is never exceeded.
  const jitter = 0.5 + Math.random() * 0.5;
  return Math.round(exp * jitter);
}

/** Retry-After is honoured when a provider bothers to send it. */
function retryAfterMs(err) {
  const raw = err?.retryAfter ?? err?.headers?.["retry-after"] ?? err?.headers?.get?.("retry-after");
  if (raw == null) return 0;
  const asNum = Number(raw);
  // A rate-limited audio bucket can ask for minutes, not seconds. Capping at a
  // minute made the wait shorter than the window and guaranteed another 429.
  if (Number.isFinite(asNum) && asNum >= 0) return Math.min(900_000, asNum * 1000);
  const when = Date.parse(String(raw));
  if (Number.isFinite(when)) return Math.min(900_000, Math.max(0, when - Date.now()));
  return 0;
}

/**
 * How long the provider says its audio window needs before it has room again.
 *
 * Groq answers a refusal with `x-ratelimit-reset-audio-seconds` ("7m26.5s") and
 * often no Retry-After at all. Waiting the ordinary sub-second backoff there just
 * collects another 429, so this figure is the wait that actually helps.
 */
function budgetResetMs(err) {
  const b = err?.budget;
  const raw = b?.resetMs ?? b?.reset ?? err?.resetMs;
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum > 0) return Math.min(900_000, asNum);
  return 0;
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Run ordered attempts until one succeeds.
 *
 * @param {Array<{label: string, run: () => Promise<any>}>} attempts
 * @param {object} [options]
 * @param {(ms: number) => Promise<void>} [options.sleep]  injected for tests
 * @param {(info: object) => void} [options.onRetry]       observability hook
 * @param {() => number} [options.now]
 * @returns {Promise<{ok: boolean, value?: any, label?: string, attempts: Array, reason?: string}>}
 */
async function runWithRetry(attempts, options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const sleep = options.sleep || defaultSleep;
  const now = options.now || Date.now;
  const log = [];
  const startedAt = now();
  // The pass deadline exists to stop waiting on a provider that will never
  // answer. A deliberate pause for a refilling budget is not that: counting it
  // made a legitimate 7-minute budget wait trip a 4-minute deadline and report
  // the chunk as a hard timeout, which is the loss this whole path prevents.
  // So the deadline is wall clock minus the time spent deliberately queued.
  let exemptMs = 0;

  if (!attempts.length) {
    return { ok: false, attempts: log, reason: "no speech engine is configured" };
  }

  // Queueing is bounded per *request*, not per key attempt. Resetting this for
  // each provider let two Groq keys pause the full allowance each, adding up to
  // twice the request deadline and getting the request killed on the wire.
  let queuedMs = 0;

  for (const attempt of attempts) {
    let tries = 0;
    let budgetWaits = 0;

    while (tries <= cfg.maxRetries) {
      if (now() - startedAt - exemptMs > cfg.deadlineMs) {
        log.push({ label: attempt.label, outcome: "deadline", reason: "pass ran out of time" });
        return {
          ok: false,
          attempts: log,
          reason: "every speech engine timed out before answering",
        };
      }

      tries += 1;
      try {
        const value = await attempt.run({ try: tries });
        log.push({ label: attempt.label, outcome: "ok", tries });
        return { ok: true, value, label: attempt.label, attempts: log };
      } catch (err) {
        const verdict = classify(err);
        log.push({
          label: attempt.label,
          outcome: verdict.kind,
          status: verdict.status || undefined,
          reason: verdict.reason,
          tries,
          message: String(err?.message || err).slice(0, 200),
        });

        // Sticky failure: this provider/key will not recover on the next try.
        if (verdict.kind === "sticky" || tries > cfg.maxRetries) break;

        // A rate-limited bucket is not a failure, it is a queue. Wait for room
        // and try the same engine again rather than dropping the audio and
        // asking a provider that has no credit either.
        if (verdict.kind === "budget") {
          budgetWaits += 1;
          if (budgetWaits > cfg.budgetWaits) break;
          const asked = Math.max(retryAfterMs(err), budgetResetMs(err));
          // With nothing to go on, a short wait just collects another 429. Groq
          // publishes how long its audio window needs, so fall back to that
          // instead of the ordinary sub-second retry backoff.
          const floor = asked > 0 ? Math.min(asked, 60_000) : 30_000;
          const roomLeft = Math.max(0, cfg.budgetTotalMs - queuedMs);
          // No room left in this request: report the chunk as queued and let the
          // caller try again, rather than pausing past the client's patience and
          // having the request aborted mid-wait.
          if (roomLeft <= 0) break;
          // The window only refills AFTER this request may wait in total.
          // Waiting in 2-minute slices is then guaranteed to collect another
          // refusal, so defer immediately and let the caller park the chunk
          // for a later run instead of burning the whole wait budget.
          if (asked > Math.max(cfg.budgetTotalMs, cfg.budgetWaitMs)) break;
          const wait = Math.min(
            cfg.budgetWaitMs,
            roomLeft,
            Math.max(asked, backoffDelay(tries, { ...cfg, baseDelayMs: floor, maxDelayMs: 60_000 }))
          );
          options.onRetry?.({ label: attempt.label, try: tries, waitMs: wait, queued: true, ...verdict });
          const waitedFrom = now();
          await sleep(wait);
          // A queue wait is not the provider stalling, so it is excused from the
          // pass deadline. Measured rather than assumed, because the caller's
          // sleep and clock are both injectable.
          const waited = Math.max(0, now() - waitedFrom);
          exemptMs += waited;
          queuedMs += waited;
          // The wait does not spend the retry budget: coming back after the
          // window refills is the point of it.
          tries -= 1;
          continue;
        }

        const wait = Math.max(
          retryAfterMs(err),
          backoffDelay(tries, cfg)
        );
        options.onRetry?.({ label: attempt.label, try: tries, waitMs: wait, ...verdict });
        await sleep(wait);
      }
    }
  }

  // Every engine was tried. Say which kinds of failure were seen, so the caller
  // can tell "the relays are down" from "we are out of credit".
  const transient = log.filter((l) => l.outcome === "transient").length;
  const budget = log.filter((l) => l.outcome === "budget").length;
  const sticky = log.filter((l) => l.outcome === "sticky").length;
  // `temporary` is structured so a caller can act on it (a smaller audio slice
  // may get through) instead of matching on an English sentence.
  const temporary = transient + budget > 0 && sticky === 0;
  // Blocked on a budget is different from refused: the audio is fine and will
  // read once the window refills, so it must be reported as deferred, not lost.
  //
  // A budget refusal anywhere is enough, even when the other engines failed
  // their own way. The reported case was exactly that shape - groq 429 for
  // audio-seconds, gemini 503 (overloaded), mistral 402 (no credit) - and
  // requiring a clean sweep of failures turned it back into 69 lost chunks.
  // Another provider's dead key does not change the fact that this audio can be
  // read once groq's window refills. An exhausted *daily* quota is classified
  // sticky above, so it never lands here.
  const deferred = budget > 0;
  const reason = deferred
    ? "the speech budget is exhausted; these regions are waiting for it to refill"
    : temporary
      ? "every speech engine gave a temporary error and did not recover"
      : "every speech engine refused the audio";

  // Would sending less audio plausibly change the answer? A transport fault or a
  // size/shape complaint might; a dead key or an unpaid account will not. So this
  // is true when anything other than auth/credit refused the audio.
  const DEAD = new Set([401, 402, 403, 404]);
  const splittable = !deferred && log.some((l) => !DEAD.has(Number(l.status)) && (l.outcome === "transient" || [400, 413, 415, 422].includes(Number(l.status))));

  return { ok: false, attempts: log, reason, temporary, splittable, deferred, transient, budget, sticky };
}

module.exports = {
  classify,
  backoffDelay,
  retryAfterMs,
  budgetResetMs,
  runWithRetry,
  quotaExhausted,
  DEFAULTS,
  TRANSIENT_STATUS,
  STICKY_STATUS,
  ROLLING_WINDOW,
  DEAD_CAP,
};
