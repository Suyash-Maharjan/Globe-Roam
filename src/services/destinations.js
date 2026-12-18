// Loads the destination list from PostgreSQL (edited in the admin dashboard) into the
// shared data module that every page reads. If the API cannot be reached, the bundled copy
// of the original data stays in place so the public site still works.
import { api } from "./api";
import { setDestinations } from "../data/destinations";

export async function loadDestinations() {
  const { destinations } = await api.get("/destinations");
  if (Array.isArray(destinations) && destinations.length) setDestinations(destinations);
  return destinations;
}
