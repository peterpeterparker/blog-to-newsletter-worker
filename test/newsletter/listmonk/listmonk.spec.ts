import { describe, it, expect, vi, afterEach } from "vitest";
import { Listmonk } from "../../../src/newsletter/listmonk/listmonk";
import type { ListmonkEnv } from "../../../src/common/types";

const mockEnv = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_SECRET: "a".repeat(32),
  NEWSLETTER_PROVIDER: "listmonk",
  LISTMONK_URL: "https://listmonk.test/",
  LISTMONK_API_USER: "api-user",
  LISTMONK_API_TOKEN: "api-token",
} satisfies ListmonkEnv;

const campaign = {
  id: 42,
  name: "Hello",
  subject: "Hello",
  from_email: "Blog <blog@test.com>",
  lists: [
    { id: 3, name: "Newsletter" },
    { id: null, name: "Deleted list" },
  ],
  type: "regular",
  content_type: "html",
  messenger: "email",
  body: "<p>Hello</p>",
  altbody: "Hello",
  headers: [{ "Reply-To": "reply@test.com" }],
  template_id: 1,
  tags: [],
};

const campaignResponse = () => new Response(JSON.stringify({ data: campaign }), { status: 200 });

describe("Listmonk", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should authenticate with the API user and token", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    await Listmonk.create(mockEnv).sendCampaign({ campaignId: "42" });

    const [, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Record<string, string>).Authorization).toBe(
      "token api-user:api-token",
    );
  });

  it("should build the API URL with or without a trailing slash", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }));

    await Listmonk.create({ ...mockEnv, LISTMONK_URL: "https://listmonk.test/sub" }).sendCampaign({
      campaignId: "42",
    });

    const [url] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://listmonk.test/sub/api/campaigns/42/status");
  });

  describe("sendCampaign", () => {
    it("should set the campaign status to running", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("{}", { status: 200 }));

      await Listmonk.create(mockEnv).sendCampaign({ campaignId: "42" });

      const [url, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://listmonk.test/api/campaigns/42/status");
      expect(options.method).toBe("PUT");
      expect(JSON.parse(options.body as string)).toEqual({ status: "running" });
    });

    it("should throw if API fails", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Error", { status: 400 }));

      await expect(Listmonk.create(mockEnv).sendCampaign({ campaignId: "42" })).rejects.toThrow(
        "Listmonk send failed",
      );
    });
  });

  describe("deleteCampaign", () => {
    it("should call correct endpoint", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

      await Listmonk.create(mockEnv).deleteCampaign({ campaignId: "42" });

      const [url, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://listmonk.test/api/campaigns/42");
      expect(options.method).toBe("DELETE");
    });

    it("should throw if API fails", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Error", { status: 404 }));

      await expect(Listmonk.create(mockEnv).deleteCampaign({ campaignId: "42" })).rejects.toThrow(
        "Listmonk delete failed",
      );
    });
  });

  describe("sendTestEmails", () => {
    it("should load the campaign and send it back with the test subscribers", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(campaignResponse())
        .mockResolvedValueOnce(new Response(JSON.stringify({ data: true }), { status: 200 }));

      await Listmonk.create(mockEnv).sendTestEmails({
        campaignId: "42",
        emails: ["test@test.com", "other@test.com"],
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);

      const [getUrl, getOptions] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(getUrl).toBe("https://listmonk.test/api/campaigns/42");
      expect(getOptions.method).toBe("GET");

      const [testUrl, testOptions] = fetchSpy.mock.calls[1] as [string, RequestInit];
      expect(testUrl).toBe("https://listmonk.test/api/campaigns/42/test");
      expect(testOptions.method).toBe("POST");

      expect(JSON.parse(testOptions.body as string)).toEqual({
        ...campaign,
        lists: [3],
        subscribers: ["test@test.com", "other@test.com"],
      });
    });

    it("should throw if the campaign cannot be loaded", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("Not found", { status: 404 }));

      await expect(
        Listmonk.create(mockEnv).sendTestEmails({ campaignId: "42", emails: ["test@test.com"] }),
      ).rejects.toThrow("Listmonk get campaign failed");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it("should throw a descriptive error if the campaign response body is empty", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("", { status: 200 }));

      await expect(
        Listmonk.create(mockEnv).sendTestEmails({ campaignId: "42", emails: ["test@test.com"] }),
      ).rejects.toThrow("Listmonk get campaign returned an invalid JSON response (status 200,");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it("should throw if the campaign response is unexpected", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { id: 42 } }), { status: 200 }),
      );

      await expect(
        Listmonk.create(mockEnv).sendTestEmails({ campaignId: "42", emails: ["test@test.com"] }),
      ).rejects.toThrow();
    });

    it("should throw if the test API fails", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(campaignResponse())
        .mockResolvedValueOnce(new Response("Error", { status: 400 }));

      await expect(
        Listmonk.create(mockEnv).sendTestEmails({ campaignId: "42", emails: ["test@test.com"] }),
      ).rejects.toThrow("Listmonk test email failed");
    });
  });
});
