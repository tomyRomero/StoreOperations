# StoreOps

StoreOps is an online store platform: a storefront for shoppers and a console for the people who run the store. One installation runs one store. Its name, look, words, prices and policies are set in the console, so opening a new store takes no code.

The web app is Next.js 16 and React 19. The API is ASP.NET Core on .NET 10, with EF Core and SQL Server. Payments, refunds and sales tax go through Stripe, in test mode only: the API refuses to start with a live key.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.jpg">
  <img src="docs/screenshots/home-light.jpg" alt="The home page of the sample store, Ansel: a sweater, a lounge chair, a lamp, a kettle and other goods in one scene, with a row of products to add to the bag">
</picture></p>

This is Ansel, the sample store. Its 40 products, its customers and their orders are made up. The product pictures are 3D renders, made in Blender.

## The store

Shoppers browse by department, filter by price, color, stock and sale, and search from any page with ⌘K or Ctrl K. The filters are part of the address, so a filtered page can be shared. A product can come in several colors and sizes, and each combination has its own price and stock. The bag is kept in the browser and joins the one saved to the account at sign-in.

| The shop | A product page |
| --- | --- |
| ![The shop: departments along the top, filters for price, color, stock and sale on the left, and product cards](docs/screenshots/shop-light.jpg) | ![A cable sweater in three colors and five sizes, navy and L picked, with its price, "Only 3 left" and the shipping and returns rules](docs/screenshots/product-light.jpg) |

Checkout takes an address and then a payment, with or without an account. Stripe works out the sales tax for the address before anyone pays. The order page follows the parcel from placed to delivered, with the carrier and tracking number.

| Paying | Following an order |
| --- | --- |
| ![The payment step: Stripe's card form beside the two items, free shipping, the tax and the total](docs/screenshots/checkout-light.jpg) | ![An order on its way, in dark mode: the UPS tracking number, the steps from placed to delivered, what's in it and where it's going](docs/screenshots/order-tracking-dark.jpg) |

## The console

The console opens on the day's work: orders to ship, products running low, and sales over 7, 30 or 90 days against the same number of days before.

![The console's home: sales, orders, average order and new customers with a chart, beside the orders to ship, what to restock and the best sellers](docs/screenshots/console-home-light.jpg)

An order opens as a packing list, and marking it shipped can email the customer the tracking number. Theme and brand changes the storefront next to a live preview: the theme (there are two), accent color, logo, words, photos and the rows on the home page. Shoppers see nothing until it's published. The other pages are for products, departments, customers, the newsletter, settings, and a log of what changed and who changed it.

| Theme and brand | Packing an order |
| --- | --- |
| ![Theme and brand: the theme, accent color, logo and store name on the left, and the real store previewed on the right](docs/screenshots/console-theme-light.jpg) | ![An order in the console: three items to tick off, and a form for the carrier, tracking number and expected delivery](docs/screenshots/console-order-light.jpg) |

Both sides have their own layout for a phone.

| Home | Product | Console |
| --- | --- | --- |
| ![The store's home page on a phone, in dark mode](docs/screenshots/phone-home-dark.jpg) | ![A coral pocket speaker on a phone, in dark mode, at $59 instead of $75](docs/screenshots/phone-product-dark.jpg) | ![The console's home on a phone: orders to ship, products to restock and sales](docs/screenshots/phone-console-light.jpg) |

## How the parts fit

```mermaid
flowchart LR
    Browser --> Web["Web app<br/>Next.js"]
    Web -->|"/api/*"| API["API<br/>ASP.NET Core"]
    API --> SQL[("SQL Server")]
    API --> Images[("Images<br/>S3-compatible storage")]
    API --> Mail["Email<br/>SMTP"]
    API <-->|"payments, tax,<br/>webhooks"| Stripe
    Browser -->|"card details"| Stripe
```

Card details go from the browser straight to Stripe. Everything else goes to the web app, which forwards `/api/*` to the API. The browser sees one site, so the sign-in cookie, which no script can read, needs no cross-site setup.

The API's contract is committed as an OpenAPI file, and the web app's TypeScript types are generated from it. A test fails when the file is out of date, so a renamed field breaks the build, not a page.

```text
api/StoreOps.Api/         The API, one folder per feature: Catalog, Cart, Checkouts, Orders, Emails, ...
api/StoreOps.Api.Tests/   Its tests
web/app/                  Routes: (root) the store, (checkout), (auth), (admin) the console
web/components/           UI by feature, and the shared pieces in ui/
web/lib/                  The API client and its types, data loading, formatting
web/tests/                Unit tests (Vitest) and browser tests (Playwright)
docker-compose.yml        SQL Server, image storage and a mail catcher for development
```

## Decisions worth reading

### The server owns every amount

The browser says which items and how many, never what they cost. The API prices the bag from the database, adds shipping, asks Stripe for the tax and creates one PaymentIntent for that total. Going back to change the address updates the same quote and the same PaymentIntent. Amounts are whole cents.

An order exists only once Stripe says the money arrived. Usually its webhook says so. The confirmation page and a job that runs every five minutes catch the times it doesn't. All three can report one payment at the same moment, and a unique index on the PaymentIntent makes sure that's still one order. See [`CheckoutService.cs`](api/StoreOps.Api/Checkouts/Services/CheckoutService.cs).

### Selling out while someone pays

Stock isn't held while a shopper types a card number, so two people can pay for the last one. When a payment arrives, each line takes its stock with a single `UPDATE` that succeeds only while enough is left. If one line can't be filled, the stock already taken for the others is put back and the order is saved as refunded. The money goes back through Stripe, and an email tells the shopper why.

The cost is that someone can be charged and then refunded. In return, an abandoned checkout never keeps stock from anyone else. See [`OrderPlacement.cs`](api/StoreOps.Api/Checkouts/Services/OrderPlacement.cs).

### Emails go through an outbox

An email is written to a table in the same transaction as the change that caused it. A saved order always has its email, and a change that's rolled back never sends one. A background worker looks every ten seconds, claims each email before sending it, and tries up to six times over about five hours. After that the email is marked failed and kept with its error.

Several copies of the API can share the work. If one stops between sending an email and recording it, that email goes out twice, which is better than not at all. See [`EmailOutboxSender.cs`](api/StoreOps.Api/Emails/EmailOutboxSender.cs).

### Guests don't get a hidden account

A guest's checkout belongs to a random key in a cookie. Their order gets a long random link, shown on the confirmation page and in its emails. The Find your order page emails the link again, and answers the same whether or not anything matched. A guest who signs up later with the same email can save the order to the account.

### Any accent color stays readable

A store picks one accent color. The code keeps the hue and moves the lightness, in OKLCH, until text in it has a contrast of at least 4.6 to 1 on the theme's light pages and 7 to 1 on its dark ones (WCAG AA asks for 4.5). That's what lets the console say "Easy to read in light and dark" beside any color. See [`brand-colors.ts`](web/lib/brand-colors.ts).

### The preview is the real store

The preview in Theme and brand is the storefront itself in a frame, with the unsaved values in its address. The server checks them and uses them only for a signed-in admin, and only inside that frame, so a link can't show anyone's words as the store's. So there is no second copy of the pages to keep up to date. See [`storefront-draft.ts`](web/lib/storefront-draft.ts).

### Every endpoint is closed by default

An endpoint needs a signed-in user unless it's marked otherwise. A test walks all the routes and fails if one is open to visitors without being on its list, or if an admin route lacks the admin policy.

A wrong password and an unknown email get the same answer, and an unknown email is checked against a stand-in hash so it takes as long. Five wrong passwords within 15 minutes lock an email for the next 15, whether or not it has an account. Admins are made on the server's command line and never from the console, so a stolen admin session can't create another admin.

### What it leaves out

Prices are in US dollars and orders ship to US addresses. The console cancels or refunds whole orders. A partial refund has to be made in Stripe, and then shows on the order.

## Running it

You need [Docker](https://www.docker.com/), the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 24](https://nodejs.org/). SQL Server's image is built for x64 only: on Apple silicon, first turn on "Use Rosetta for x86_64/amd64 emulation on Apple Silicon" in Docker Desktop's settings.

Set a password for the local database in `.env` (at least 8 characters, with uppercase, lowercase and digits) and use the same one in the connection string.

```bash
git clone https://github.com/tomyRomero/StoreOperations.git
cd StoreOperations
cp .env.example .env            # then set STOREOPS_SQL_PASSWORD in it
docker compose up -d --wait

cd api
dotnet user-secrets set "ConnectionStrings:Database" \
  "Server=localhost,14330;Database=StoreOps;User Id=sa;Password=<your password>;TrustServerCertificate=True" \
  --project StoreOps.Api
dotnet run --project StoreOps.Api -- seed    # builds the sample store
dotnet run --project StoreOps.Api            # http://localhost:5200
```

In a second terminal:

```bash
cd web
npm ci
npm run dev                     # http://localhost:3200
```

Sign in as `customer@example.test`, or as `admin@example.test` to open the console at `/admin`. The password for both is `Demo-Pass-123!`. The emails the store sends are at http://localhost:8025, in Mailpit. The store also runs without Mailpit.

The seed deletes the database and builds it again, so it only runs against a StoreOps database on your own machine. To keep your data after a schema change, run `dotnet tool restore` and `dotnet ef database update --project StoreOps.Api` in `api/` instead.

### Taking test payments

Without Stripe keys the store runs, checkout says payments aren't set up yet, and the console says they're off. To pay, you need a [Stripe](https://stripe.com) account in test mode with Stripe Tax turned on, and the [Stripe CLI](https://docs.stripe.com/stripe-cli), which passes Stripe's webhooks on to the API:

```bash
stripe login
stripe listen --forward-to localhost:5200/api/stripe/webhook \
  --events payment_intent.succeeded,charge.refunded,refund.failed,charge.dispute.created,charge.dispute.closed
```

It prints a webhook secret. Give it to the API with your secret key, from `api/`:

```bash
dotnet user-secrets set "Stripe:SecretKey" "sk_test_..." --project StoreOps.Api
dotnet user-secrets set "Stripe:WebhookSecret" "whsec_..." --project StoreOps.Api
```

In `web/`, copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to your `pk_test_...` key. Restart both, and pay with card `4242 4242 4242 4242`, any future date and any three digits.

## Testing

```bash
(cd api && dotnet test)
(cd web && npm run lint && npm run typecheck && npm test)
```

- **API:** about 340 tests, most of them over HTTP against a real SQL Server in a container, with a stand-in for Stripe. They include two shoppers paying for the last item, one webhook delivered twice at once, refunds, the email outbox, rate limits and lockouts.
- **Web:** ESLint, TypeScript, and about 240 unit tests of the logic behind the pages.
- **Browser:** 20 Playwright tests in Chromium. They buy as a guest and as a customer with Stripe's test card, ship an order, reset a password from the emailed link, get to the payment step with only the keyboard, and check ten pages with axe in light and dark mode.

GitHub Actions runs the API and web tests, the web build, the API's format check and the 15 browser tests that need no Stripe keys on every pull request and every push to `main`. The five that need Stripe keys run only on my machine. The store hasn't been tried in Safari or Firefox, on a real phone or with a screen reader.

The browser tests need the store running and seeded. They sign in more often than the ten times a minute the API allows, so start the API with `RateLimits__Credentials__PermitLimit=1000` in its environment. Then, in `web/`:

```bash
npx playwright install chromium
npm run e2e                               # all of them, with Stripe set up as above
npm run e2e -- --grep-invert @stripe      # the 15 that need no Stripe keys
```

## In production

The API doesn't start in production without these settings, and names the ones that are missing:

| Setting | What it is |
| --- | --- |
| `ConnectionStrings__Database` | The SQL Server database |
| `Storage__Bucket` | The private bucket for images |
| `Site__PublicUrl` | The store's address, for the links in emails |
| `Email__Host`, `Email__FromAddress` | The SMTP server, and the address emails come from |
| `ForwardedHeaders__KnownNetworks__0` | The network the web app calls the API from, such as `10.0.0.0/24` |

Payments also need `Stripe__SecretKey` and `Stripe__WebhookSecret`, with a webhook in Stripe that sends the five events above to `/api/stripe/webhook`. Any S3-compatible storage works. For one that isn't Amazon's, such as Cloudflare R2, set `Storage__ServiceUrl`, `Storage__AccessKey` and `Storage__SecretKey`. A mail server that asks for a sign-in needs `Email__Username` and `Email__Password`.

The web app needs `API_URL` both when it's built and when it runs, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` when it's built, and `SITE_URL` for link previews and the sitemap.

Both build into container images: `docker build api`, where the API listens on port 8080, and `docker build --build-arg API_URL=http://api:8080 web`, where the web app listens on 3000. `SITE_URL` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` are build arguments of the web image too.

The API doesn't change the database's schema when it starts: apply the migrations first, with the `dotnet ef` command above. For the first admin, sign up in the store and run the API with `make-admin someone@example.com`. `remove-admin` undoes it.

Put the web app behind a proxy that handles HTTPS, and leave no other way in. The rate limits count visitors by the last address in `X-Forwarded-For`, so the proxy must set that header or add the visitor's address at its end. The API believes the header only from the network named above.

### As a public demo

With `Demo__Enabled=true` on both the API and the web app, anyone can open the console with one click, and nothing they change is saved. The API refuses every write except the bag, checkout, signing out and Stripe's webhook. Guests buy as a made-up shopper, whatever the browser sends, and only by card, because Stripe's other ways to pay ask for the visitor's own details. No email goes out, so the `Email__` settings aren't needed. Search engines are asked to stay away. While the API or its database is still starting, the store says that it's waking up. Use Stripe's test keys.

The demo has a database of its own, named `StoreOpsDemo`. In production the API doesn't start with the setting on and another database, or with the setting off and this one.

`reset-demo` empties the tables and fills them with the sample store again. Run it every night, because the sample orders are dated from the day they're made. It's in the API's image and needs the same settings:

```sh
docker run --rm --env-file demo.env <the API's image> reset-demo
```

It only runs with the setting on and that database, which it never creates or deletes.

## Contact

Made by Tomy F. Romero. Questions about the project are welcome at tomyfletcher99@hotmail.com.

© 2024 to 2026 Tomy F. Romero. All rights reserved. The code is public to read, but isn't licensed for reuse; see [LICENSE](LICENSE).

[![LinkedIn](https://img.shields.io/badge/-LinkedIn-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/tomyromero/)
[![Portfolio](https://img.shields.io/badge/-Portfolio-5800FF?style=flat&logo=vercel&logoColor=white)](https://tomyromero.vercel.app)

## Acknowledgments

- [Stripe](https://stripe.com) for payments and sales tax, in test mode.
- [Radix UI](https://www.radix-ui.com) for accessible dialogs, menus and selects, and [Lucide](https://lucide.dev) for the icons.
- [Geist](https://vercel.com/font) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif) from Google Fonts.
- [Testcontainers](https://testcontainers.com), [S3Mock](https://github.com/adobe/S3Mock) and [Mailpit](https://mailpit.axllent.org) for testing against the real thing.
