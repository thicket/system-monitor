import Conf from "conf";
import * as path from "path";

export interface MonitorConfig {
  interval: number;
  watchPaths: string[];
  screenshotDir: string;
  logLevel: "debug" | "info" | "warn" | "error";
  thresholds: {
    cpu: number;
    memory: number;
    disk: number;
    temperature: number;
  };
}

const defaults: MonitorConfig = {
  interval: 5000,
  watchPaths: [],
  screenshotDir: "./screenshots",
  logLevel: "info",
  thresholds: {
    cpu: 80,
    memory: 80,
    disk: 90,
    temperature: 80,
  },
};

export class ConfigManager {
  private store: Conf<MonitorConfig>;

  constructor() {
    this.store = new Conf<MonitorConfig>({
      projectName: "system-monitor",
      defaults,
    });
  }

  get<K extends keyof MonitorConfig>(key: K): MonitorConfig[K] {
    return this.store.get(key);
  }

  set<K extends keyof MonitorConfig>(key: K, value: MonitorConfig[K]): void {
    this.store.set(key, value);
  }

  getAll(): MonitorConfig {
    return this.store.store;
  }

  reset(): void {
    this.store.clear();
    this.store.set(defaults);
  }

  getConfigPath(): string {
    return path.join(this.store.path, "..");
  }
}
