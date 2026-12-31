import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

export const extractionModels = ["gpt-6.1-terra", "gpt-6-luna"] as const;
export type ExtractionModel = (typeof extractionModels)[number];
export class EnrichmentPreferences {
  constructor(private path: string) {}
  getModel(): ExtractionModel {
    if (!existsSync(this.path)) return "gpt-6.1-terra";
    try {
      const parsed = JSON.parse(readFileSync(this.path, "utf8")) as {
        model?: unknown;
      };
      return extractionModels.includes(parsed.model as ExtractionModel)
        ? (parsed.model as ExtractionModel)
        : "gpt-6.1-terra";
    } catch {
      return "gpt-6.1-terra";
    }
  }
  setModel(model: unknown): ExtractionModel {
    if (!extractionModels.includes(model as ExtractionModel))
      throw Error("Unsupported extraction model");
    mkdirSync(dirname(this.path), { recursive: true });
    const temporary = this.path + ".tmp";
    writeFileSync(temporary, JSON.stringify({ model }), { mode: 0o600 });
    renameSync(temporary, this.path);
    return model as ExtractionModel;
  }
}
