import { afterEach, expect, it, vi } from "vitest";
import { found, required } from "@/lib/api/answers";
import { publicApi } from "@/lib/api/server";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllGlobals());

const answer = async (status: number) => ({ response: new Response(null, { status }) });

it("tells something that isn't there from an API that's down", async () => {
  await expect(found(answer(404))).resolves.toBeNull();
  await expect(found(answer(500))).rejects.toThrow("500");
});

it("prefers a fresh answer to one kept past its time, unless the API is down or can't be reached", async () => {
  const store = (storeName: string, status = 200) => Response.json({ storeName }, { status, headers: { date: new Date(Date.now() - 120_000).toUTCString() } });
  const read = async (fresh: () => Promise<Response>) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(store("Yesterday")).mockImplementationOnce(fresh));
    return (await required(publicApi.GET("/api/store"))).storeName;
  };

  await expect(read(async () => store("Today"))).resolves.toBe("Today");
  await expect(read(async () => store("Down", 503))).resolves.toBe("Yesterday");
  await expect(read(async () => Promise.reject(new TypeError("fetch failed")))).resolves.toBe("Yesterday");
});
