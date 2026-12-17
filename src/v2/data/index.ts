import { CITIES, MARKETS, SERVICES, TRADES } from "./fixtures/places";
import { CONTRACTORS } from "./fixtures/contractors";
import { PROJECTS } from "./fixtures/projects";
import { sampleOrders } from "./fixtures/orders";
import { createLocalRepository, type Repository, type Seed } from "./repository";

export * from "./types";
export * from "./validation";
export * from "./pricing";
export * from "./orders";
export * from "./results";
export * from "./adcopy";
export { draftFromText } from "./jobdrop";
export * from "./growth";
export { FormError, ME, DEFAULT_INSTANT_REPLY, jobFromProject, type ProRepository, type CheckoutErrors } from "./pro";
export { createLocalRepository, QuoteValidationError, randomCode, type Repository, type Seed, type DevSnapshot } from "./repository";

export const SEED: Seed = { trades: TRADES, services: SERVICES, markets: MARKETS, cities: CITIES, contractors: CONTRACTORS, projects: PROJECTS, orders: sampleOrders(PROJECTS) };

/** The one place that chooses the data source. Swap this for a hosted repository later. */
export function createRepository(): Repository {
  return createLocalRepository(SEED);
}
