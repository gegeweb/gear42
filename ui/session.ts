import type { DemoState, WindowState } from "../desktop/service";
import { demoStore as identities } from "./identity";
import { demoStore as descriptions } from "./editorial";
import { demoStore as technical } from "./technicalDemo";
import { demoStore as relations } from "./relations";
import { mediaStore } from "./media";
const stores: Record<string, Map<string, unknown>> = {
  identities,
  descriptions,
  technical,
  relations,
  mediaStore,
};
let version = 0;
export function snapshot() {
  const demo: DemoState = {};
  for (const [name, map] of Object.entries(stores))
    demo[name] = Array.from(map);
  return { version, demo };
}
export function receive({
  version: next,
  demo,
}: Pick<WindowState, "version" | "demo">) {
  version = next;
  for (const [name, map] of Object.entries(stores)) {
    map.clear();
    for (const [key, value] of demo[name] ?? []) map.set(key, value);
  }
}
