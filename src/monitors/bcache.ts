import { readdirSync, existsSync, readFileSync } from "fs";
import { join } from "path";

export interface BcacheStats {
  uuid: string;
  label: string;
  cacheDevice: string;
  backingDevice: string;
  state: string;
  dirtyData: string;
  stats: {
    total: BcacheStatValues;
    fiveMinute: BcacheStatValues;
    hour: BcacheStatValues;
    day: BcacheStatValues;
  };
  timestamp: number;
}

export interface BcacheStatValues {
  bypassed: number;
  cacheBypassHits: number;
  cacheBypassMisses: number;
  cacheHitRatio: number;
  cacheHits: number;
  cacheMissCollisions: number;
  cacheMisses: number;
}

export class BcacheMonitor {
  private bcacheBasePath: string = "/sys/fs/bcache";
  private blockBcachePath: string = "/sys/block";

  async getBcacheUuids(): Promise<string[]> {
    if (!existsSync(this.bcacheBasePath)) {
      return [];
    }

    const entries = readdirSync(this.bcacheBasePath);
    return entries.filter(
      (e) =>
        e.includes("-") &&
        !["pendings_cleanup", "register", "register_quiet"].includes(e),
    );
  }

  private readUint64(filePath: string): number {
    try {
      const content = readFileSync(filePath, "utf-8").trim();
      const value = content.replace(/[^\d.]/g, "");
      return parseFloat(value) || 0;
    } catch {
      return 0;
    }
  }

  private readString(filePath: string): string {
    try {
      return readFileSync(filePath, "utf-8").trim();
    } catch {
      return "";
    }
  }

  private readStatValues(basePath: string): {
    total: BcacheStatValues;
    fiveMinute: BcacheStatValues;
    hour: BcacheStatValues;
    day: BcacheStatValues;
  } {
    const statsDir = join(basePath, "stats_total");
    const stats5mDir = join(basePath, "stats_five_minute");
    const statsHourDir = join(basePath, "stats_hour");
    const statsDayDir = join(basePath, "stats_day");

    const readStatDir = (dir: string): BcacheStatValues => ({
      bypassed: this.readUint64(join(dir, "bypassed")),
      cacheBypassHits: this.readUint64(join(dir, "cache_bypass_hits")),
      cacheBypassMisses: this.readUint64(join(dir, "cache_bypass_misses")),
      cacheHitRatio: this.readUint64(join(dir, "cache_hit_ratio")),
      cacheHits: this.readUint64(join(dir, "cache_hits")),
      cacheMissCollisions: this.readUint64(join(dir, "cache_miss_collisions")),
      cacheMisses: this.readUint64(join(dir, "cache_misses")),
    });

    return {
      total: existsSync(statsDir)
        ? readStatDir(statsDir)
        : this.emptyStatValues(),
      fiveMinute: existsSync(stats5mDir)
        ? readStatDir(stats5mDir)
        : this.emptyStatValues(),
      hour: existsSync(statsHourDir)
        ? readStatDir(statsHourDir)
        : this.emptyStatValues(),
      day: existsSync(statsDayDir)
        ? readStatDir(statsDayDir)
        : this.emptyStatValues(),
    };
  }

  private emptyStatValues(): BcacheStatValues {
    return {
      bypassed: 0,
      cacheBypassHits: 0,
      cacheBypassMisses: 0,
      cacheHitRatio: 0,
      cacheHits: 0,
      cacheMissCollisions: 0,
      cacheMisses: 0,
    };
  }

  async getBcacheInfo(uuid: string): Promise<BcacheStats | null> {
    const basePath = join(this.bcacheBasePath, uuid);
    if (!existsSync(basePath)) {
      return null;
    }

    const label = this.readString(join(basePath, "label"));
    let state = this.readString(join(basePath, "state"));
    let dirtyData = "0";
    let cacheDevice = "";
    let backingDevice = "";

    try {
      const bdevPath = join(basePath, "bdev0");
      if (existsSync(bdevPath)) {
        backingDevice = this.readString(join(bdevPath, "backing_dev_name"));
      }
    } catch {
      // ignore
    }

    try {
      const cache0Path = join(basePath, "cache0");
      if (existsSync(cache0Path)) {
        const devLink = this.readString(join(cache0Path, "dev"));
        if (devLink) {
          const match = devLink.match(/\/(\S+)$/);
          if (match) {
            cacheDevice = match[1];
          }
        }
      }
    } catch {
      // ignore
    }

    const bcacheDevices = readdirSync(this.blockBcachePath).filter((d) =>
      d.startsWith("bcache"),
    );
    for (const dev of bcacheDevices) {
      const devPath = join(this.blockBcachePath, dev, "bcache");
      if (existsSync(devPath)) {
        const devState = this.readString(join(devPath, "state"));
        if (devState) {
          state = devState;
        }
        const devDirtyData = this.readString(join(devPath, "dirty_data"));
        if (devDirtyData) {
          dirtyData = devDirtyData;
        }
        break;
      }
    }

    return {
      uuid,
      label: label || "Unnamed",
      cacheDevice,
      backingDevice,
      state,
      dirtyData,
      stats: this.readStatValues(basePath),
      timestamp: Date.now(),
    };
  }

  async getAll(): Promise<BcacheStats[]> {
    const uuids = await this.getBcacheUuids();
    const results: BcacheStats[] = [];

    for (const uuid of uuids) {
      const info = await this.getBcacheInfo(uuid);
      if (info) {
        results.push(info);
      }
    }

    return results;
  }

  async getCacheHitRate(uuid: string): Promise<number> {
    const info = await this.getBcacheInfo(uuid);
    if (!info) return 0;
    return info.stats.fiveMinute.cacheHitRatio;
  }

  async getRecentStats(
    uuid: string,
    period: "5min" | "hour" | "day" | "total" = "5min",
  ): Promise<BcacheStatValues | null> {
    const info = await this.getBcacheInfo(uuid);
    if (!info) return null;

    switch (period) {
      case "5min":
        return info.stats.fiveMinute;
      case "hour":
        return info.stats.hour;
      case "day":
        return info.stats.day;
      case "total":
        return info.stats.total;
      default:
        return info.stats.fiveMinute;
    }
  }

  isAvailable(): boolean {
    return existsSync(this.bcacheBasePath);
  }
}
