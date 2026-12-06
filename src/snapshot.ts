import { z } from "zod";

import { CliError } from "./errors.js";
import { isValidDateKey } from "./time.js";
import { WARNING_CODES } from "./types.js";

const DateKey = z.string().refine(isValidDateKey, "Expected a valid YYYY-MM-DD date");
const IsoTimestamp = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Expected an ISO timestamp");
const NonNegativeInteger = z.number().int().nonnegative();
const NonNegativeNumber = z.number().finite().nonnegative();

export const WarningSchema = z
  .object({
    code: z.enum(WARNING_CODES),
    message: z.string().min(1),
  })
  .strict();

const PeriodSchema = z
  .object({
    start: DateKey,
    end: DateKey,
    timezone: z.string().min(1),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.start > value.end) {
      context.addIssue({
        code: "custom",
        message: "period.start must be on or before period.end",
        path: ["start"],
      });
    }
  });

const IdentitySchema = z
  .object({
    name: z.string().min(1).nullable(),
    // Legacy 0.1.x field. New snapshots omit it; old ones must keep opening.
    handle: z.string().min(1).nullable().optional(),
  })
  .strict();

const TopSpendModelSchema = z
  .object({
    model: z.string().min(1),
    spendUsd: NonNegativeNumber,
    share: z.number().min(0).max(1),
  })
  .strict();

const TopAgentSchema = z
  .object({
    agent: z.string().min(1),
    totalTokens: NonNegativeInteger,
    spendUsd: NonNegativeNumber,
    tokenShare: z.number().min(0).max(1).nullable(),
    spendShare: z.number().min(0).max(1).nullable(),
  })
  .strict();

const BusiestWeekSchema = z
  .object({
    start: DateKey,
    end: DateKey,
    activeDays: NonNegativeInteger,
  })
  .strict();

const TopModelSchema = z
  .object({
    model: z.string().min(1),
    activeDays: NonNegativeInteger,
  })
  .strict();

const StatsSchema = z
  .object({
    totalTokens: NonNegativeInteger,
    cacheReadShare: z.number().min(0).max(1).nullable(),
    spendUsd: NonNegativeNumber.nullable(),
    spendStatus: z.enum(["complete", "partial", "unavailable"]),
    topSpendModel: TopSpendModelSchema.nullable(),
    topAgent: TopAgentSchema.nullable(),
    activeDays: NonNegativeInteger,
    sessions: NonNegativeInteger.nullable(),
    sessionsStatus: z.enum(["complete", "partial", "unavailable"]),
    activeWeeks: NonNegativeInteger,
    currentStreakDays: NonNegativeInteger,
    longestStreakDays: NonNegativeInteger,
    busiestWeeks: z.array(BusiestWeekSchema).max(3),
    topModels: z.array(TopModelSchema).max(5),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.spendStatus === "unavailable") {
      if (value.spendUsd !== null) {
        context.addIssue({
          code: "custom",
          message: "spendUsd must be null when spendStatus is unavailable",
          path: ["spendUsd"],
        });
      }
      if (value.topSpendModel !== null) {
        context.addIssue({
          code: "custom",
          message: "topSpendModel must be null when spendStatus is unavailable",
          path: ["topSpendModel"],
        });
      }
    } else if (value.spendUsd === null) {
      context.addIssue({
        code: "custom",
        message: "spendUsd must be a number unless spendStatus is unavailable",
        path: ["spendUsd"],
      });
    }

    if (value.spendUsd !== null && value.spendUsd > 0 && value.topSpendModel === null) {
      context.addIssue({
        code: "custom",
        message: "topSpendModel is required when priced spend is positive",
        path: ["topSpendModel"],
      });
    }
    if (value.spendUsd === 0 && value.topSpendModel !== null) {
      context.addIssue({
        code: "custom",
        message: "topSpendModel must be null when priced spend is zero",
        path: ["topSpendModel"],
      });
    }
    if (value.topSpendModel !== null && value.topSpendModel.spendUsd <= 0) {
      context.addIssue({
        code: "custom",
        message: "topSpendModel.spendUsd must be positive",
        path: ["topSpendModel", "spendUsd"],
      });
    }
    if (value.sessionsStatus === "unavailable" && value.sessions !== null) {
      context.addIssue({
        code: "custom",
        message: "sessions must be null when sessionsStatus is unavailable",
        path: ["sessions"],
      });
    }
    if (value.sessionsStatus === "complete" && value.sessions === null) {
      context.addIssue({
        code: "custom",
        message: "sessions must be a number when sessionsStatus is complete",
        path: ["sessions"],
      });
    }
  });

const PersonaSchema = z
  .object({
    id: z.enum(["switcher", "sprinter", "loyalist", "mixer", "regular", "your-year"]),
    label: z.string().min(1),
    line: z.string().min(1),
    facts: z.array(z.string().min(1)).min(1).max(2),
    confidence: z.enum(["high", "low"]),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.id === "your-year" && value.confidence !== "low") {
      context.addIssue({
        code: "custom",
        message: "your-year must use low confidence",
        path: ["confidence"],
      });
    }
    if (value.id !== "your-year" && value.confidence !== "high") {
      context.addIssue({
        code: "custom",
        message: "qualifying personas must use high confidence",
        path: ["confidence"],
      });
    }
  });

const SourceSchema = z
  .object({
    agent: z.string().min(1),
    totalTokens: NonNegativeInteger,
    spendUsd: NonNegativeNumber,
    activeDays: NonNegativeInteger.default(0),
  })
  .strict();

const DailyActivitySchema = z
  .object({
    date: DateKey,
    totalTokens: NonNegativeInteger,
  })
  .strict();

const PricingSchema = z
  .object({
    mode: z.literal("calculate"),
    offline: z.literal(true),
    unpricedModels: z.array(z.string().min(1)),
    estimatedModels: z.array(z.string().min(1)),
  })
  .strict();

export const SnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: IsoTimestamp,
    period: PeriodSchema,
    identity: IdentitySchema,
    stats: StatsSchema,
    activity: z.array(DailyActivitySchema),
    persona: PersonaSchema,
    sources: z.array(SourceSchema),
    pricing: PricingSchema,
    warnings: z.array(WarningSchema),
  })
  .strict();

export type Snapshot = z.infer<typeof SnapshotSchema>;
export type SnapshotStats = Snapshot["stats"];
export type SnapshotTopSpendModel = NonNullable<SnapshotStats["topSpendModel"]>;
export type SnapshotTopAgent = NonNullable<SnapshotStats["topAgent"]>;
export type Persona = Snapshot["persona"];
export type Period = Snapshot["period"];
export type Identity = Snapshot["identity"];

function issuePaths(error: z.ZodError): string {
  return error.issues
    .map((issue) => (issue.path.length === 0 ? "<root>" : issue.path.join(".")))
    .join(", ");
}

export function validateSnapshot(input: unknown): Snapshot {
  const result = SnapshotSchema.safeParse(input);
  if (!result.success) {
    throw new CliError(`Snapshot validation failed at: ${issuePaths(result.error)}`);
  }
  return result.data;
}
