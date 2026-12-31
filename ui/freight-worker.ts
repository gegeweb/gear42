import { compareFreight } from "../desktop/freight-calculator";
import type {
  FreightConfiguration,
  FreightConstraints,
  FreightDemand,
} from "../desktop/freight-calculator";

self.onmessage = (
  event: MessageEvent<{
    demand: FreightDemand[];
    configurations: FreightConfiguration[];
    constraints?: FreightConstraints;
  }>,
) => {
  try {
    self.postMessage({
      ok: true,
      result: compareFreight(
        event.data.demand,
        event.data.configurations,
        event.data.constraints,
      ),
    });
  } catch (error) {
    self.postMessage({
      ok: false,
      error:
        error instanceof Error ? error.message : "Freight calculation failed",
    });
  }
};
