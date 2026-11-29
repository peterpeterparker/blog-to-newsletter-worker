import { describe, it, expect, vi, afterEach } from "vitest";
import { Env } from "../../../src/common/types";
import { TelegramCallback } from "../../../src/callback/telegram/telegram";

const mockEnv: Env = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_SECRET: "a".repeat(32),
  NEWSLETTER_PROVIDER: "mailchimp",
  MAILCHIMP_API_KEY: "test-mailchimp-key-us21",
};

const mockListmonkEnv: Env = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_SECRET: "a".repeat(32),
  NEWSLETTER_PROVIDER: "listmonk",
  LISTMONK_URL: "https://listmonk.test",
  LISTMONK_API_USER: "api-user",
  LISTMONK_API_TOKEN: "api-token",
};

const secret = "a".repeat(32);
const validPath = `/telegram/${secret}`;

const makeRequest = (body: unknown, path = validPath) => ({
  method: "POST" as const,
  url: `https://example.com${path}`,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const makeCallbackQuery = (data: string) => ({
  callback_query: {
    id: "query123",
    data,
    message: {
      message_id: 1,
      chat: { id: 12345 },
      text: "New newsletter draft ready",
    },
  },
});

describe("TelegramCallback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("handle", () => {
    it("should return 403 if path does not match secret", async () => {
      const request = makeRequest(makeCallbackQuery("send:campaign123"), "/telegram/wrong");
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(403);
    });

    it("should return 200 if request body is invalid", async () => {
      const request = makeRequest({ invalid: "body" });
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(200);
    });

    it("should return 200 OK if no callback_query", async () => {
      const request = makeRequest({});
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(200);
      expect(response.body).toBe("OK");
    });

    it("should return 400 if callback data format is invalid", async () => {
      const request = makeRequest(makeCallbackQuery("invalid-format"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(400);
    });

    it("should handle send action and return 200", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("send:campaign123"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(200);
    });

    it("should handle discard action and return 200", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("discard:campaign123"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(200);
    });

    it("should handle test action and return 200", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("test:campaign123:test@test.com"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(200);
    });

    it("should not edit message after test email is sent", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("test:campaign123:test@test.com"));
      const url = new URL(request.url);

      await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(fetchSpy).toHaveBeenCalledTimes(2);

      const urls = fetchSpy.mock.calls.map(([url]) => url as string);
      expect(urls.some((url) => url.includes("editMessageText"))).toBe(false);
    });

    it("should return 500 if test email fails", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("Error", { status: 500 }))
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("test:campaign123:test@test.com"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(500);
    });

    it("should return 500 if test action has no emails", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("test:campaign123"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(500);
    });

    it("should return 500 if send campaign fails", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("Error", { status: 500 }))
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("send:campaign123"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(500);
    });

    it("should return 500 if discard campaign fails", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("Error", { status: 500 }))
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("discard:campaign123"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockEnv).handle({ url, request });

      expect(response.status).toBe(500);
    });
  });
  describe("handle with listmonk", () => {
    const callUrls = (fetchSpy: { mock: { calls: unknown[][] } }): string[] =>
      fetchSpy.mock.calls.map(([url]) => url as string);

    it("should send the campaign with listmonk", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("send:42"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockListmonkEnv).handle({ url, request });

      expect(response.status).toBe(200);

      const [campaignUrl, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(campaignUrl).toBe("https://listmonk.test/api/campaigns/42/status");
      expect(options.method).toBe("PUT");
      expect(callUrls(fetchSpy).some((url) => url.includes("mailchimp"))).toBe(false);
    });

    it("should discard the campaign with listmonk", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("discard:42"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockListmonkEnv).handle({ url, request });

      expect(response.status).toBe(200);

      const [campaignUrl, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(campaignUrl).toBe("https://listmonk.test/api/campaigns/42");
      expect(options.method).toBe("DELETE");
    });

    it("should send test emails with listmonk", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ data: { id: 42, lists: [{ id: 3 }] } }), { status: 200 }),
        )
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("test:42:test@test.com"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockListmonkEnv).handle({ url, request });

      expect(response.status).toBe(200);
      expect(callUrls(fetchSpy).slice(0, 2)).toEqual([
        "https://listmonk.test/api/campaigns/42",
        "https://listmonk.test/api/campaigns/42/test",
      ]);
    });

    it("should return 500 if listmonk send fails", async () => {
      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response("Error", { status: 500 }))
        .mockResolvedValue(new Response("{}", { status: 200 }));

      const request = makeRequest(makeCallbackQuery("send:42"));
      const url = new URL(request.url);

      const response = await TelegramCallback.create(mockListmonkEnv).handle({ url, request });

      expect(response.status).toBe(500);
    });
  });
});
