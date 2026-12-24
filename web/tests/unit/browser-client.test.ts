import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";

// In place before the client is created. Node, unlike a browser, needs a whole address to build a request.
const answer = vi.hoisted(() => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("Request", class extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, "https://store.example"), init);
    }
  });
  return fetch;
});

afterEach(() => answer.mockReset());

describe("the browser's API client", () => {
  // Every form and button reads the answer to stop its spinner and say what happened
  it("answers a lost connection instead of throwing", async () => {
    answer.mockRejectedValue(new TypeError("Failed to fetch"));

    const { data, error, response } = await api.POST("/api/cart/items", { body: { variantId: 1, quantity: 1 } });

    expect(data).toBeUndefined();
    expect(response.ok).toBe(false);
    expect(problemMessage(error)).toMatch(/couldn't reach the store/);
  });

  it("answers a connection lost halfway through the same way", async () => {
    const cutOff = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"lines":['));
        controller.error(new TypeError("network error"));
      },
    });
    answer.mockResolvedValue(new Response(cutOff, { status: 200, headers: { "content-type": "application/json" } }));

    const { data, error, response } = await api.GET("/api/cart");

    expect(data).toBeUndefined();
    expect(response.ok).toBe(false);
    expect(problemMessage(error)).toMatch(/couldn't reach the store/);
  });

  // Or a new price would show in the store only once the old one runs out
  it("tells the store after a save in the console, and only then", async () => {
    answer.mockImplementation(async () => new Response(null, { status: 204 }));

    await api.DELETE("/api/cart/items/{variantId}", { params: { path: { variantId: 1 } } });
    await api.GET("/api/admin/settings");
    expect(answer).not.toHaveBeenCalledWith("/kept-answers", expect.anything());

    await api.DELETE("/api/admin/categories/{id}", { params: { path: { id: 1 } } });
    expect(answer).toHaveBeenLastCalledWith("/kept-answers", { method: "DELETE" });
  });
});
