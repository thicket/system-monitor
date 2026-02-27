import { describe, it, expect } from "vitest";
import { SystemResourcesMonitor } from "../src/monitors/system-resources";
import { TemperatureMonitor } from "../src/monitors/temperature";
import { GpuMonitor } from "../src/monitors/gpu";
import { BcacheMonitor } from "../src/monitors/bcache";
import { FileSystemMonitor } from "../src/monitors/filesystem";
import { ProcessMonitor } from "../src/monitors/process";
import { ActivityMonitor } from "../src/monitors/activity";
import {
  formatBytes,
  formatPercentage,
  formatTemperature,
  formatUptime,
  formatTimestamp,
  formatSpeed,
  truncate,
  colorize,
} from "../src/utils/formatters";

describe("SystemResourcesMonitor", () => {
  it("should get CPU info", async () => {
    const monitor = new SystemResourcesMonitor();
    const cpu = await monitor.getCpuInfo();
    expect(cpu).toHaveProperty("brand");
    expect(cpu).toHaveProperty("cores");
    expect(cpu).toHaveProperty("usage");
  });

  it("should get memory info", async () => {
    const monitor = new SystemResourcesMonitor();
    const mem = await monitor.getMemoryInfo();
    expect(mem).toHaveProperty("total");
    expect(mem).toHaveProperty("used");
    expect(mem).toHaveProperty("free");
    expect(mem.total).toBeGreaterThan(0);
  });

  it("should get disk info", async () => {
    const monitor = new SystemResourcesMonitor();
    const disk = await monitor.getDiskInfo();
    expect(Array.isArray(disk)).toBe(true);
    if (disk.length > 0) {
      expect(disk[0]).toHaveProperty("mount");
      expect(disk[0]).toHaveProperty("size");
    }
  });

  it("should get network info", async () => {
    const monitor = new SystemResourcesMonitor();
    const network = await monitor.getNetworkInfo();
    expect(Array.isArray(network)).toBe(true);
  });

  it("should get OS info", async () => {
    const monitor = new SystemResourcesMonitor();
    const os = await monitor.getOsInfo();
    expect(os).toHaveProperty("hostname");
    expect(os).toHaveProperty("platform");
  });

  it("should get all resources at once", async () => {
    const monitor = new SystemResourcesMonitor();
    const all = await monitor.getAll();
    expect(all).toHaveProperty("cpu");
    expect(all).toHaveProperty("memory");
    expect(all).toHaveProperty("disk");
    expect(all).toHaveProperty("network");
    expect(all).toHaveProperty("os");
  });

  it("should format uptime", () => {
    const monitor = new SystemResourcesMonitor();
    expect(monitor.formatUptime(0)).toBe("< 1m");
    expect(monitor.formatUptime(60)).toBe("1m");
    expect(monitor.formatUptime(3600)).toBe("1h");
    expect(monitor.formatUptime(86400)).toBe("1d");
    expect(monitor.formatUptime(90000)).toBe("1d 1h");
  });
});

describe("TemperatureMonitor", () => {
  it("should get CPU temperature", async () => {
    const monitor = new TemperatureMonitor();
    const temp = await monitor.getCpuTemperature();
    expect(temp).toHaveProperty("main");
    expect(temp).toHaveProperty("cores");
  });

  it("should get all temperatures", async () => {
    const monitor = new TemperatureMonitor();
    const all = await monitor.getAll();
    expect(all).toHaveProperty("cpu");
    expect(all).toHaveProperty("timestamp");
  });

  it("should format temperature", () => {
    const monitor = new TemperatureMonitor();
    expect(monitor.formatTemperature(50)).toBe("50.0°C");
    expect(monitor.formatTemperature(null)).toBe("N/A");
  });

  it("should get GPU temperature from ROCm", async () => {
    const monitor = new TemperatureMonitor();
    const temps = await monitor.getGpuTemperature();
    expect(Array.isArray(temps)).toBe(true);
  });

  it("should get disk temperature", async () => {
    const monitor = new TemperatureMonitor();
    const temps = await monitor.getDiskTemperature();
    expect(Array.isArray(temps)).toBe(true);
  });

  it("should get battery temperature", async () => {
    const monitor = new TemperatureMonitor();
    const temp = await monitor.getBatteryTemperature();
    expect(temp === null || typeof temp === "number").toBe(true);
  });
});

describe("GpuMonitor", () => {
  it("should check ROCm availability", () => {
    const monitor = new GpuMonitor();
    const available = monitor.isRocmAvailable();
    expect(typeof available).toBe("boolean");
  });

  it("should get GPU info", async () => {
    const monitor = new GpuMonitor();
    const gpus = await monitor.getGpuInfo();
    expect(Array.isArray(gpus)).toBe(true);
  });

  it("should get GPU info with custom path", async () => {
    const monitor = new GpuMonitor("/opt/rocm/bin/rocm-smi");
    const gpus = await monitor.getGpuInfo();
    expect(Array.isArray(gpus)).toBe(true);
  });

  it("should get ROCm devices", async () => {
    const monitor = new GpuMonitor();
    const devices = await monitor.getRocmDevices();
    expect(Array.isArray(devices)).toBe(true);
  });
});

describe("BcacheMonitor", () => {
  it("should check bcache availability", () => {
    const monitor = new BcacheMonitor();
    const available = monitor.isAvailable();
    expect(typeof available).toBe("boolean");
  });

  it("should get bcache UUIDs", async () => {
    const monitor = new BcacheMonitor();
    const uuids = await monitor.getBcacheUuids();
    expect(Array.isArray(uuids)).toBe(true);
  });

  it("should get all bcache info", async () => {
    const monitor = new BcacheMonitor();
    const bcaches = await monitor.getAll();
    expect(Array.isArray(bcaches)).toBe(true);
  });

  it("should get cache hit rate", async () => {
    const monitor = new BcacheMonitor();
    const rate = await monitor.getCacheHitRate("invalid-uuid");
    expect(typeof rate).toBe("number");
  });

  it("should get recent stats", async () => {
    const monitor = new BcacheMonitor();
    const stats = await monitor.getRecentStats("invalid-uuid", "5min");
    expect(stats === null || typeof stats === "object").toBe(true);
  });

  it("should get recent stats with different periods", async () => {
    const monitor = new BcacheMonitor();
    const statsHour = await monitor.getRecentStats("invalid-uuid", "hour");
    const statsDay = await monitor.getRecentStats("invalid-uuid", "day");
    const statsTotal = await monitor.getRecentStats("invalid-uuid", "total");
    expect(statsHour === null || typeof statsHour === "object").toBe(true);
    expect(statsDay === null || typeof statsDay === "object").toBe(true);
    expect(statsTotal === null || typeof statsTotal === "object").toBe(true);
  });
});

describe("FileSystemMonitor", () => {
  it("should create instance", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor).toBeDefined();
  });

  it("should check if watching", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.isWatching()).toBe(false);
  });

  it("should get watched paths when not watching", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.getWatchedPaths()).toEqual([]);
  });

  it("should get events", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.getEvents()).toEqual([]);
  });

  it("should get events with limit", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.getEvents(10)).toEqual([]);
  });

  it("should get events by type", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.getEventsByType("add")).toEqual([]);
  });

  it("should get recent changes", () => {
    const monitor = new FileSystemMonitor();
    expect(monitor.getRecentChanges(60)).toEqual([]);
  });

  it("should clear events", () => {
    const monitor = new FileSystemMonitor();
    monitor.clearEvents();
    expect(monitor.getEvents()).toEqual([]);
  });

  it("should close when not watching", async () => {
    const monitor = new FileSystemMonitor();
    await monitor.close();
    expect(monitor.isWatching()).toBe(false);
  });
});

describe("ProcessMonitor", () => {
  it("should get process list", async () => {
    const monitor = new ProcessMonitor();
    const processes = await monitor.getProcessList(5);
    expect(Array.isArray(processes)).toBe(true);
    expect(processes.length).toBeLessThanOrEqual(5);
  });

  it("should get process stats", async () => {
    const monitor = new ProcessMonitor();
    const stats = await monitor.getProcessStats();
    expect(stats).toHaveProperty("total");
    expect(stats).toHaveProperty("running");
    expect(stats).toHaveProperty("sleeping");
    expect(stats).toHaveProperty("stopped");
    expect(stats).toHaveProperty("zombie");
  });

  it("should find process by name", async () => {
    const monitor = new ProcessMonitor();
    const results = await monitor.findProcess("init");
    expect(Array.isArray(results)).toBe(true);
  });

  it("should get services", async () => {
    const monitor = new ProcessMonitor();
    const services = await monitor.getServices();
    expect(Array.isArray(services)).toBe(true);
  });

  it("should get specific service", async () => {
    const monitor = new ProcessMonitor();
    const service = await monitor.getService("non-existent-service");
    expect(service === null || typeof service === "object").toBe(true);
  });
});

describe("ActivityMonitor", () => {
  it("should create instance", () => {
    const monitor = new ActivityMonitor();
    expect(monitor).toBeDefined();
  });

  it("should get key count", () => {
    const monitor = new ActivityMonitor();
    expect(monitor.getKeyCount()).toBe(0);
  });

  it("should get mouse click count", () => {
    const monitor = new ActivityMonitor();
    expect(monitor.getMouseClickCount()).toBe(0);
  });

  it("should get mouse move count", () => {
    const monitor = new ActivityMonitor();
    expect(monitor.getMouseMoveCount()).toBe(0);
  });

  it("should get last activity time", () => {
    const monitor = new ActivityMonitor();
    const time = monitor.getLastActivityTime();
    expect(typeof time).toBe("number");
    expect(time).toBeGreaterThan(0);
  });

  it("should get idle time", () => {
    const monitor = new ActivityMonitor();
    const idle = monitor.getIdleTime();
    expect(typeof idle).toBe("number");
    expect(idle).toBeGreaterThanOrEqual(0);
  });

  it("should reset counts", () => {
    const monitor = new ActivityMonitor();
    monitor.resetCounts();
    expect(monitor.getKeyCount()).toBe(0);
    expect(monitor.getMouseClickCount()).toBe(0);
    expect(monitor.getMouseMoveCount()).toBe(0);
  });

  it("should stop without error", async () => {
    const monitor = new ActivityMonitor();
    await monitor.stop();
    expect(true).toBe(true);
  });
});

describe("Formatters", () => {
  describe("formatBytes", () => {
    it("should format 0 bytes", () => {
      expect(formatBytes(0)).toBe("0 B");
    });

    it("should format bytes", () => {
      expect(formatBytes(512)).toBe("512 B");
    });

    it("should format kilobytes", () => {
      expect(formatBytes(1024)).toBe("1 KB");
    });

    it("should format megabytes", () => {
      expect(formatBytes(1024 * 1024)).toBe("1 MB");
    });

    it("should format gigabytes", () => {
      expect(formatBytes(1024 * 1024 * 1024)).toBe("1 GB");
    });

    it("should accept custom decimals", () => {
      expect(formatBytes(1024, 0)).toBe("1 KB");
      expect(formatBytes(1536, 1)).toBe("1.5 KB");
    });
  });

  describe("formatPercentage", () => {
    it("should format percentage", () => {
      expect(formatPercentage(50)).toBe("50.0%");
    });

    it("should format with custom decimals", () => {
      expect(formatPercentage(33.333, 2)).toBe("33.33%");
    });
  });

  describe("formatTemperature", () => {
    it("should format temperature", () => {
      expect(formatTemperature(50)).toBe("50.0°C");
    });

    it("should handle null", () => {
      expect(formatTemperature(null)).toBe("N/A");
    });

    it("should handle undefined", () => {
      expect(formatTemperature(undefined)).toBe("N/A");
    });
  });

  describe("formatUptime", () => {
    it("should format less than 1 minute", () => {
      expect(formatUptime(0)).toBe("< 1m");
      expect(formatUptime(30)).toBe("< 1m");
    });

    it("should format minutes", () => {
      expect(formatUptime(60)).toBe("1m");
      expect(formatUptime(120)).toBe("2m");
    });

    it("should format hours", () => {
      expect(formatUptime(3600)).toBe("1h");
      expect(formatUptime(3660)).toBe("1h 1m");
    });

    it("should format days", () => {
      expect(formatUptime(86400)).toBe("1d");
      expect(formatUptime(90000)).toBe("1d 1h");
    });
  });

  describe("formatTimestamp", () => {
    it("should format timestamp", () => {
      const timestamp = new Date("2024-01-01T12:00:00Z").getTime();
      const result = formatTimestamp(timestamp);
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("formatSpeed", () => {
    it("should format speed", () => {
      expect(formatSpeed(1024)).toBe("1 KB/s");
      expect(formatSpeed(1024 * 1024)).toBe("1 MB/s");
    });
  });

  describe("truncate", () => {
    it("should not truncate short strings", () => {
      expect(truncate("hello", 10)).toBe("hello");
    });

    it("should truncate long strings", () => {
      expect(truncate("hello world", 8)).toBe("hello...");
    });

    it("should handle exact length", () => {
      expect(truncate("hello", 5)).toBe("hello");
    });
  });

  describe("colorize", () => {
    it("should return green for low values", () => {
      expect(colorize(50, { warning: 70, critical: 90 })).toBe("🟢 50.0%");
    });

    it("should return yellow for warning values", () => {
      expect(colorize(75, { warning: 70, critical: 90 })).toBe("🟡 75.0%");
    });

    it("should return red for critical values", () => {
      expect(colorize(95, { warning: 70, critical: 90 })).toBe("🔴 95.0%");
    });
  });
});
