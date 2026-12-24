// Fails at once, with what to start, instead of letting every test time out
export default async function globalSetup() {
  const store = process.env.E2E_BASE_URL ?? "http://localhost:3200";
  const response = await fetch(`${store}/api/store`).catch(() => undefined);
  if (!response?.ok) throw new Error(`Couldn't reach the store and its API (${store}, which forwards /api to the API). Start it before running the end-to-end tests.`);
}
