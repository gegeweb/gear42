import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

export type SecretProvider = "langsearch" | "openai";
export type AsyncSafeStorage = {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  getSelectedStorageBackend?(): string;
  encryptStringAsync(value: string): Promise<Uint8Array>;
  decryptStringAsync(value: Uint8Array): Promise<{ result: string }>;
};
type EncryptedSecrets = Partial<Record<SecretProvider, string>>;

export class EnrichmentSecrets {
  constructor(
    private path: string,
    private storage: AsyncSafeStorage,
    private platform: string,
  ) {}
  private async available() {
    if (!(await this.storage.isAsyncEncryptionAvailable())) return false;
    return !(
      this.platform === "linux" &&
      this.storage.getSelectedStorageBackend?.() === "basic_text"
    );
  }
  private encrypted(): EncryptedSecrets {
    if (!existsSync(this.path)) return {};
    const parsed = JSON.parse(readFileSync(this.path, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw Error("Invalid encrypted provider credentials");
    const row = parsed as Record<string, unknown>;
    const result: EncryptedSecrets = {};
    for (const provider of ["langsearch", "openai"] as const) {
      if (row[provider] === undefined) continue;
      if (
        typeof row[provider] !== "string" ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(row[provider])
      )
        throw Error("Invalid encrypted provider credential");
      result[provider] = row[provider];
    }
    if (Object.keys(row).some((key) => !["langsearch", "openai"].includes(key)))
      throw Error("Unexpected encrypted provider credential");
    return result;
  }
  async status() {
    const secure = await this.available();
    if (!secure) return { available: false, langsearch: false, openai: false };
    const values = this.encrypted();
    return {
      available: true,
      langsearch: !!values.langsearch,
      openai: !!values.openai,
    };
  }
  async set(values: Partial<Record<SecretProvider, string>>) {
    if (!(await this.available()))
      throw Error("Secure credential storage unavailable");
    const encrypted = this.encrypted();
    for (const provider of ["langsearch", "openai"] as const) {
      const value = values[provider];
      if (value === undefined) continue;
      if (typeof value !== "string" || !value.trim() || value.length > 4096)
        throw Error("Invalid provider credential");
      encrypted[provider] = Buffer.from(
        await this.storage.encryptStringAsync(value.trim()),
      ).toString("base64");
    }
    this.write(encrypted);
  }
  async remove(provider: SecretProvider) {
    if (!(await this.available()))
      throw Error("Secure credential storage unavailable");
    const encrypted = this.encrypted();
    delete encrypted[provider];
    this.write(encrypted);
  }
  async get(provider: SecretProvider) {
    if (!(await this.available()))
      throw Error("Secure credential storage unavailable");
    const encrypted = this.encrypted()[provider];
    if (!encrypted) return undefined;
    return (
      await this.storage.decryptStringAsync(Buffer.from(encrypted, "base64"))
    ).result;
  }
  private write(value: EncryptedSecrets) {
    mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
    const temporary = this.path + ".tmp";
    writeFileSync(temporary, JSON.stringify(value), { mode: 0o600, flag: "w" });
    chmodSync(temporary, 0o600);
    renameSync(temporary, this.path);
    chmodSync(this.path, 0o600);
  }
}

export function credentialsPath(userData: string) {
  return join(userData, "enrichment", "credentials.enc.json");
}
