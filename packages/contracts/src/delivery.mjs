import { commandError } from "./error.mjs";

export const NEW_PROJECT_DELIVERY = "spec";
const LEGACY_DELIVERY = "acceptance-criteria";

// A confirmed obligation is distinct from a preference or a request for review.
export function deliveryRequirement(value) {
  if (value === undefined) return null;
  if (value === "clarification") throw commandError("Clarify the material delivery requirement before continuing.", "delivery-clarification", 409);
  if (value === "scenarios") return "Scenario evidence is mandatory";
  if (value === "security-document") return "A dedicated SECURITY.md is mandatory";
  if (value === "compliance-document") return "A dedicated COMPLIANCE.md is mandatory";
  throw commandError("Use scenarios, security-document, compliance-document or clarification for deliveryRequirement.", "invalid-delivery-requirement", 400);
}

export function normalizeDelivery(value) {
  if (value === "acd") return LEGACY_DELIVERY;
  if (value === "spec" || value === LEGACY_DELIVERY) return value;
  throw commandError(`Invalid delivery ${JSON.stringify(value)}. Use spec or acceptance-criteria (alias acd).`, "invalid-delivery", 400);
}

// Creation alone consults a project setting. Validate both inputs even if policy overrides them.
export function resolveDelivery({ delivery, projectDefault, requiresScenarios = false } = {}) {
  const fallback = projectDefault === undefined ? LEGACY_DELIVERY : normalizeDelivery(projectDefault);
  const requested = delivery === undefined ? fallback : normalizeDelivery(delivery);
  return requiresScenarios ? LEGACY_DELIVERY : requested;
}

// A missing field in a readable legacy record has a known meaning. A missing record does not.
export function recordedDelivery(meta, rawText) {
  if (meta == null) return null;
  if (typeof rawText === "string") {
    const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(rawText)?.[1];
    const declarations = header?.match(/^delivery:.*$/gm) ?? [];
    if (declarations.length > 1) {
      throw commandError("Duplicate delivery fields. Record one delivery method per milestone.", "invalid-delivery", 400);
    }
    if (declarations.length && !/^delivery:[ \t]*(?:"[^"]*"|'[^']*'|[^"'\s]+)[ \t]*$/.test(declarations[0])) {
      throw commandError("Malformed delivery field. Use spec or acceptance-criteria (alias acd).", "invalid-delivery", 400);
    }
  }
  return Object.hasOwn(meta, "delivery") ? normalizeDelivery(meta.delivery) : LEGACY_DELIVERY;
}
