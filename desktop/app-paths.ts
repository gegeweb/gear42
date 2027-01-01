import { join } from "node:path";

export function packagedUserDataPath(appData: string): string {
  return join(appData, "Gear42", "Packaged");
}

export function packagedSessionDataPath(appData: string): string {
  return join(packagedUserDataPath(appData), "Session");
}
