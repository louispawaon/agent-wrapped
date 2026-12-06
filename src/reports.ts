import { z } from "zod";

import { CliError } from "./errors.js";

const NonNegativeInteger = z.number().int().nonnegative();
const NonNegativeNumber = z.number().finite().nonnegative();

export const ModelBreakdownSchema = z
  .object({
    modelName: z.string().min(1),
    inputTokens: NonNegativeInteger,
    outputTokens: NonNegativeInteger,
    cacheCreationTokens: NonNegativeInteger,
    cacheReadTokens: NonNegativeInteger,
    totalTokens: NonNegativeInteger.optional(),
    cost: NonNegativeNumber,
    missingPricing: z.boolean().optional(),
    estimatedPricing: z.boolean().optional(),
  })
  .passthrough();

export const AgentRowSchema = z
  .object({
    agent: z.string().min(1),
    inputTokens: NonNegativeInteger,
    outputTokens: NonNegativeInteger,
    cacheCreationTokens: NonNegativeInteger,
    cacheReadTokens: NonNegativeInteger,
    totalTokens: NonNegativeInteger,
    totalCost: NonNegativeNumber,
    modelBreakdowns: z.array(ModelBreakdownSchema),
  })
  .passthrough();

export const DailyRowSchema = z
  .object({
    agent: z.string().min(1),
    period: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    inputTokens: NonNegativeInteger,
    outputTokens: NonNegativeInteger,
    cacheCreationTokens: NonNegativeInteger,
    cacheReadTokens: NonNegativeInteger,
    totalTokens: NonNegativeInteger,
    totalCost: NonNegativeNumber,
    modelBreakdowns: z.array(ModelBreakdownSchema),
    agents: z.array(AgentRowSchema).optional(),
    metadata: z
      .object({
        agents: z.array(z.string()).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const TotalsSchema = z
  .object({
    totalTokens: NonNegativeInteger.optional(),
    totalCost: NonNegativeNumber.optional(),
    unpricedModels: z.array(z.string()).optional(),
    estimatedModels: z.array(z.string()).optional(),
  })
  .passthrough();

export const DailyReportSchema = z
  .object({
    daily: z.array(DailyRowSchema),
    totals: TotalsSchema.optional(),
  })
  .passthrough();

export const SessionRowSchema = z
  .object({
    agent: z.string().min(1),
    period: z.string().min(1),
    inputTokens: NonNegativeInteger,
    outputTokens: NonNegativeInteger,
    cacheCreationTokens: NonNegativeInteger,
    cacheReadTokens: NonNegativeInteger,
    totalTokens: NonNegativeInteger,
    totalCost: NonNegativeNumber,
    modelBreakdowns: z.array(ModelBreakdownSchema),
    metadata: z
      .object({
        lastActivity: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const SessionReportSchema = z
  .object({
    session: z.array(SessionRowSchema),
    totals: TotalsSchema.optional(),
  })
  .passthrough();

export type AgentRow = z.infer<typeof AgentRowSchema>;
export type DailyRow = z.infer<typeof DailyRowSchema>;
export type DailyReport = z.infer<typeof DailyReportSchema>;
export type SessionRow = z.infer<typeof SessionRowSchema>;
export type SessionReport = z.infer<typeof SessionReportSchema>;
export type ModelBreakdown = z.infer<typeof ModelBreakdownSchema>;

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => (issue.path.length === 0 ? "<root>" : issue.path.join(".")))
    .join(", ");
}

export function parseDailyReport(input: unknown): DailyReport {
  const result = DailyReportSchema.safeParse(input);
  if (!result.success) {
    throw new CliError(
      `ccusage daily report did not match the expected shape at: ${describeIssues(result.error)}`,
    );
  }
  return result.data;
}

export function parseSessionReport(input: unknown): SessionReport {
  const result = SessionReportSchema.safeParse(input);
  if (!result.success) {
    throw new CliError(
      `ccusage session report did not match the expected shape at: ${describeIssues(result.error)}`,
    );
  }
  return result.data;
}
