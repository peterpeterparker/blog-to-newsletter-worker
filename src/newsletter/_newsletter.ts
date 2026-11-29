import type { Factory } from "../common/types";
import type { CampaignPayload, TestEmailsPayload } from "../common/newsletter";

export interface Newsletter {
  sendCampaign(params: CampaignPayload): Promise<void>;
  deleteCampaign(params: CampaignPayload): Promise<void>;
  sendTestEmails(params: TestEmailsPayload): Promise<void>;
}

export function NewsletterProvider(_constructor: Factory<Newsletter>) {}
