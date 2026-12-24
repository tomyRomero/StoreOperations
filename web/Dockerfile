# The app's packages for the platform the image is for: the image resizer (sharp) has a native part
FROM node:24-alpine AS modules
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# The build runs on the machine's own platform, whatever it builds for, so it isn't emulated
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Both are fixed into the build: the address /api/* is forwarded to, and Stripe's publishable key
ARG API_URL
ARG SITE_URL
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
RUN test -n "$API_URL" || { echo "Pass --build-arg API_URL=<the API's address>"; exit 1; }
# The resizer's native part comes from the first stage instead
RUN NEXT_OUTPUT=standalone npm run build && rm -rf .next/standalone/node_modules/@img

FROM node:24-alpine
WORKDIR /app
ARG API_URL
ARG SITE_URL
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 API_URL=$API_URL SITE_URL=$SITE_URL
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=modules /app/node_modules/@img ./node_modules/@img
USER node
EXPOSE 3000
CMD ["node", "server.js"]
