import { z } from "zod";
import { TestEmailsBodySchema } from "../../common/newsletter";

export const MailchimpSendTestEmailCodec = z.codec(TestEmailsBodySchema, z.string(), {
  decode: ({ emails }) =>
    JSON.stringify({
      test_emails: emails,
      send_type: "html",
    }),
  encode: (json) => JSON.parse(json),
});
