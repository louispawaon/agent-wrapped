export const WARNING_CODES = [
  "UNPRICED_MODELS",
  "PARTIAL_PRICING",
  "SESSIONS_PARTIAL",
  "SESSIONS_UNAVAILABLE",
  "COST_ONLY_DAYS",
  "THIN_DATA",
  "PERSONA_FALLBACK",
  "TIMEZONE_FALLBACK",
  "SOURCES_PARTIAL",
] as const;

export type WarningCode = (typeof WARNING_CODES)[number];

export interface Warning {
  code: WarningCode;
  message: string;
}
