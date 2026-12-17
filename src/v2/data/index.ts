import { CITIES, MARKETS, SERVICES, TRADES } from "./fixtures/places";
import { CONTRACTORS } from "./fixtures/contractors";
import { PROJECTS } from "./fixtures/projects";
import { createLocalRepository, type Repository, type Seed } from "./repository";

export * from "./types";
export * from "./validation";
export { createLocalRepository, QuoteValidationError, randomCode, type Repository, type Seed, type DevSnapshot } from "./repository";

export const SEED: Seed = { trades: TRADES, services: SERVICES, markets: MARKETS, cities: CITIES, contractors: CONTRACTORS, projects: PROJECTS };

/** The one place that chooses the data source. Swap this for a hosted repository later. */
export function createRepository(): Repository {
  return createLocalRepository(SEED);
}
