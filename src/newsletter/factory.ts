import type { Env } from "../common/types";
import type { Newsletter } from "./_newsletter";
import { Mailchimp } from "./mailchimp/mailchimp";
import { Listmonk } from "./listmonk/listmonk";

export const createNewsletterProvider = (env: Env): Newsletter => {
  switch (env.NEWSLETTER_PROVIDER) {
    case "mailchimp":
      return Mailchimp.create(env);
    case "listmonk":
      return Listmonk.create(env);
  }
};
