import { ImageResponse } from "next/og";
import { getStoreSettings } from "@/lib/data/catalog";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// What a shared link shows when the page has no picture of its own: the store's name and tagline
export default async function ShareImage() {
  const { storeName, storefront } = await getStoreSettings();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 28,
          padding: 96,
          background: "white",
          color: "#17141f",
          borderBottom: `20px solid ${storefront.accentColor ?? "#17141f"}`,
        }}
      >
        <div style={{ fontSize: storeName.length > 24 ? 72 : 112, lineHeight: 1.05, letterSpacing: "-0.04em" }}>{storeName}</div>
        {storefront.tagline && <div style={{ fontSize: 40, lineHeight: 1.3, color: "#5d5869" }}>{storefront.tagline}</div>}
      </div>
    ),
    // The store can change its name and tagline at any time
    { ...size, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
