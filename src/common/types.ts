import { z } from "zod";

export interface Factory<T> {
  /** @throws {Error} if required configuration is missing */
  create(env: Env): T;
}

export type Result = { status: "success" } | { status: "error"; err: unknown };

const BaseEnvSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_SECRET: z.string().min(32),
});

const MailchimpEnvSchema = BaseEnvSchema.extend({
  NEWSLETTER_PROVIDER: z.literal("mailchimp"),
  MAILCHIMP_API_KEY: z.string().min(1),
});

export type MailchimpEnv = z.infer<typeof MailchimpEnvSchema>;

const ListmonkEnvSchema = BaseEnvSchema.extend({
  NEWSLETTER_PROVIDER: z.literal("listmonk"),
  LISTMONK_URL: z.url(),
  LISTMONK_API_USER: z.string().min(1),
  LISTMONK_API_TOKEN: z.string().min(1),
});

export type ListmonkEnv = z.infer<typeof ListmonkEnvSchema>;

export const EnvSchema = z.discriminatedUnion("NEWSLETTER_PROVIDER", [
  MailchimpEnvSchema,
  ListmonkEnvSchema,
]);

export type Env = z.infer<typeof EnvSchema>;
