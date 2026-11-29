import { z } from "zod";

const CampaignPayloadSchema = z.strictObject({
  campaignId: z.string(),
});

export type CampaignPayload = z.infer<typeof CampaignPayloadSchema>;

export const TestEmailsBodySchema = z.object({
  emails: z.array(z.email()).min(1),
});

export type TestEmailsBody = z.infer<typeof TestEmailsBodySchema>;

const TestEmailsPayloadSchema = z.strictObject({
  ...CampaignPayloadSchema.shape,
  ...TestEmailsBodySchema.shape,
});

export type TestEmailsPayload = z.infer<typeof TestEmailsPayloadSchema>;
