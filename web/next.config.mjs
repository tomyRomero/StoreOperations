// Where the .NET API listens (the same default as lib/api/config.ts). Read when building: the rewrite's
// destination is fixed in the build, so API_URL must be set for `next build` as well as `next start`.
const apiUrl = process.env.API_URL ?? "http://localhost:5200";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only the container image (Dockerfile) runs the standalone server. `npm start` serves the usual build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Pages also get a content policy, new with each request (proxy.ts). The API's answers pass through without
  // these, so it sets its own (EdgeSecurity.cs).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
          // Browsers follow it only once they've reached the site over HTTPS, so it does nothing locally
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
  // Addresses from the first version of the store (/adminorders, /adminaddproduct/3, /account/myaddresses)
  // redirect to their current pages. Query strings (filters, search) carry over.
  async redirects() {
    return [
      ["/adminactivity", "/admin/activity"],
      ["/adminorders/updateorder/:orderNumber", "/admin/orders/:orderNumber"],
      ["/adminorders/:orderNumber", "/admin/orders/:orderNumber"],
      ["/adminorders", "/admin/orders"],
      ["/adminaddproduct/deal/:id", "/admin/products/:id"],
      ["/adminaddproduct/:id", "/admin/products/:id"],
      ["/adminaddproduct", "/admin/products/new"],
      ["/adminproducts", "/admin/products"],
      ["/adminaddcategory/:id", "/admin/categories/:id"],
      ["/adminaddcategory", "/admin/categories/new"],
      ["/admincategories", "/admin/categories"],
      ["/adminusers/:id", "/admin/customers/:id"],
      ["/adminusers", "/admin/customers"],
      ["/adminnewsletter", "/admin/newsletter"],
      ["/adminsettings", "/admin/settings"],
      ["/account/myaddresses", "/account/addresses"],
    ].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async rewrites() {
    return {
      // Every /api/* request goes to the .NET API, before Next looks at its own routes. The browser only
      // ever talks to this site, so the API's sign-in cookie just works and no cross-site setup is needed.
      // Next passes X-Forwarded-For on unchanged: in production the proxy in front of Next must set it, because
      // the API's rate limits count visitors by it.
      beforeFiles: [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }],
    };
  },
};

export default nextConfig;
