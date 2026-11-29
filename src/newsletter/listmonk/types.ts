import { z } from "zod";
import { TestEmailsBodySchema } from "../../common/newsletter";

/**
 * The campaign as returned by GET /api/campaigns/{id}. Only the fields we
 * transform are described, all others are kept as-is to be sent back to
 * the test endpoint.
 *
 * @see https://listmonk.app/docs/apis/campaigns/#get-apicampaignscampaign_id
 */
const ListmonkCampaignSchema = z.looseObject({
  // The list id is null when the list has been deleted after the campaign was created
  lists: z.array(z.looseObject({ id: z.number().nullable() })),
});

export type ListmonkCampaign = z.infer<typeof ListmonkCampaignSchema>;

export const ListmonkCampaignResponseSchema = z.object({
  data: ListmonkCampaignSchema,
});

export const ListmonkSendStatusBody = JSON.stringify({ status: "running" });

/**
 * listmonk's test endpoint expects the full campaign plus
 * the e-mail addresses of the subscribers to send it to.
 *
 * @see https://listmonk.app/docs/apis/campaigns/#post-apicampaignscampaign_idtest
 */
export const ListmonkSendTestEmailCodec = z.codec(
  z.object({
    campaign: ListmonkCampaignSchema,
    ...TestEmailsBodySchema.shape,
  }),
  z.string(),
  {
    decode: ({ campaign: { lists, ...rest }, emails }) =>
      JSON.stringify({
        ...rest,
        lists: lists.map(({ id }) => id).filter((id) => id !== null),
        subscribers: emails,
      }),
    encode: (json) => JSON.parse(json),
  },
);
