import type { ListmonkEnv } from "../../common/types";
import type { CampaignPayload, TestEmailsPayload } from "../../common/newsletter";
import {
  type ListmonkCampaign,
  ListmonkCampaignResponseSchema,
  ListmonkSendStatusBody,
  ListmonkSendTestEmailCodec,
} from "./types";
import { NewsletterProvider } from "../_newsletter";

@NewsletterProvider
export class Listmonk {
  readonly #apiUrl: string;
  readonly #requestHeaders: Record<string, string>;

  private constructor({
    url,
    apiUser,
    apiToken,
  }: {
    url: string;
    apiUser: string;
    apiToken: string;
  }) {
    this.#apiUrl = new URL("api", url.endsWith("/") ? url : `${url}/`).href;

    // https://listmonk.app/docs/apis/apis/
    this.#requestHeaders = {
      Authorization: `token ${apiUser}:${apiToken}`,
      "Content-Type": "application/json",
    };
  }

  static create(env: ListmonkEnv): Listmonk {
    const { LISTMONK_URL, LISTMONK_API_USER, LISTMONK_API_TOKEN } = env;

    return new this({
      url: LISTMONK_URL,
      apiUser: LISTMONK_API_USER,
      apiToken: LISTMONK_API_TOKEN,
    });
  }

  /**
   * @see https://listmonk.app/docs/apis/campaigns/#put-apicampaignscampaign_idstatus
   */
  async sendCampaign({ campaignId }: CampaignPayload): Promise<void> {
    const res = await fetch(`${this.#apiUrl}/campaigns/${campaignId}/status`, {
      method: "PUT",
      headers: this.#requestHeaders,
      body: ListmonkSendStatusBody,
    });

    if (!res.ok) {
      throw new Error(`Listmonk send failed: ${await res.text()}`);
    }
  }

  /**
   * @see https://listmonk.app/docs/apis/campaigns/#delete-apicampaignscampaign_id
   */
  async deleteCampaign({ campaignId }: CampaignPayload): Promise<void> {
    const res = await fetch(`${this.#apiUrl}/campaigns/${campaignId}`, {
      method: "DELETE",
      headers: this.#requestHeaders,
    });

    if (!res.ok) {
      throw new Error(`Listmonk delete failed: ${await res.text()}`);
    }
  }

  /**
   * Note: listmonk only sends test e-mails to addresses that exist as subscribers.
   *
   * @see https://listmonk.app/docs/apis/campaigns/#post-apicampaignscampaign_idtest
   */
  async sendTestEmails({ campaignId, emails }: TestEmailsPayload): Promise<void> {
    const campaign = await this.#getCampaign({ campaignId });

    const res = await fetch(`${this.#apiUrl}/campaigns/${campaignId}/test`, {
      method: "POST",
      headers: this.#requestHeaders,
      body: ListmonkSendTestEmailCodec.decode({ campaign, emails }),
    });

    if (!res.ok) {
      throw new Error(`Listmonk test email failed: ${await res.text()}`);
    }
  }

  async #getCampaign({ campaignId }: CampaignPayload): Promise<ListmonkCampaign> {
    const res = await fetch(`${this.#apiUrl}/campaigns/${campaignId}`, {
      method: "GET",
      headers: this.#requestHeaders,
    });

    if (!res.ok) {
      throw new Error(`Listmonk get campaign failed: ${await res.text()}`);
    }

    const text = await res.text();

    console.log("**DEBUG**:", text);

    const json = (() => {
      try {
        return JSON.parse(text);
      } catch (err: unknown) {
        throw new Error(
          `Listmonk get campaign returned an invalid JSON response (status ${res.status}, ${this.#describeHeaders(res)}): "${text.slice(0, 500)}"`,
          { cause: err },
        );
      }
    })();

    const parsed = ListmonkCampaignResponseSchema.safeParse(json);

    if (!parsed.success) {
      throw new Error(
        `Listmonk get campaign returned an unexpected response (status ${res.status}): "${text.slice(0, 500)}"`,
        { cause: parsed.error },
      );
    }

    return parsed.data.data;
  }

  #describeHeaders(res: Response): string {
    return ["content-type", "content-length", "content-encoding", "transfer-encoding"]
      .map((name) => `${name}: ${res.headers.get(name) ?? "-"}`)
      .join(", ");
  }
}
