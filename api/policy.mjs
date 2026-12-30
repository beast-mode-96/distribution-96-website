// 96 Distribution public API: client-side quorum illustrations only. Never an actual grant.
// No keys, shares or customer data pass through this module; the private
// custodian verifies real signatures server-side. Prototype, not production.
export const PARTIES = ["company", "user", "msr"];
export function evaluateAuthentication(signatures = {}) {
  const valid = PARTIES.filter((p) => signatures[p] === true);
  return { granted: false, wouldMeetQuorum: valid.length === 3, productionReady: false, validCount: valid.length, required: 3, missing: PARTIES.filter((p) => signatures[p] !== true) };
}
export function evaluateRecovery(approvals = {}) {
  const valid = PARTIES.filter((p) => approvals[p] === true);
  return { granted: false, wouldMeetQuorum: valid.length >= 2, productionReady: false, validCount: valid.length, required: 2 };
}
export class ChallengeGuard {
  #seen = new Set();
  check({ nonce, audience, expiresAt } = {}, { expectedAudience, now = Date.now() } = {}) {
    if (!nonce || typeof nonce !== "string") return { ok: false, reason: "nonce_missing" };
    if (audience !== expectedAudience) return { ok: false, reason: "audience_mismatch" };
    if (!Number.isFinite(expiresAt) || expiresAt <= now) return { ok: false, reason: "expired" };
    if (this.#seen.has(nonce)) return { ok: false, reason: "replay" };
    this.#seen.add(nonce);
    return { ok: true };
  }
}
