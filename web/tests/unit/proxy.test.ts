import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { draftHeader } from "@/lib/storefront-draft";
import { config, proxy } from "../../proxy";

const visit = (path: string, init?: ConstructorParameters<typeof NextRequest>[1]) => proxy(new NextRequest(new URL(path, "https://store.example"), init));

// What the page's code reads, after the proxy
const sentOn = (response: Response, header: string) => response.headers.get(`x-middleware-request-${header}`);

describe("the proxy", () => {
  it.each([["/", true], ["/contact", true], ["/products/1", true], ["/api/products", false]])("on %s runs: %s", (url, runs) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(runs);
  });

  it("takes a storefront draft only in the console's own frame, never from a link or a header sent from outside", () => {
    const draftIn = (dest: string, site: string) =>
      sentOn(visit("/products?draft=abc", { headers: { "sec-fetch-dest": dest, "sec-fetch-site": site } }), draftHeader);

    expect(draftIn("iframe", "same-origin")).toBe("abc");
    expect(draftIn("iframe", "cross-site")).toBeNull();
    expect(draftIn("document", "same-origin")).toBeNull();
    expect(sentOn(visit("/products?draft=abc"), draftHeader)).toBeNull();
    expect(sentOn(visit("/products", { headers: { [draftHeader]: "abc" } }), draftHeader)).toBeNull();
  });

  it("gives the browser and the page the same content policy, with a new nonce each time", () => {
    const response = visit("/");
    const policy = response.headers.get("content-security-policy");
    const nonce = sentOn(response, "x-nonce");

    expect(policy).toContain(`script-src 'self' 'nonce-${nonce}'`);
    expect(sentOn(response, "content-security-policy")).toBe(policy);
    expect(sentOn(visit("/"), "x-nonce")).not.toBe(nonce);
  });

  it("shows the page again after a form is sent without its script", () => {
    const response = visit("/sign-in?callbackUrl=%2Fcart", { method: "POST", body: "email=ada%40example.test" });
    expect(response.status).toBe(303);
    expect(getRedirectUrl(response)).toBe("https://store.example/sign-in?callbackUrl=%2Fcart");
  });
});
