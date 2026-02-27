#!/usr/bin/env node

import * as path from "path";
import { Command } from "commander";
import { SystemResourcesMonitor } from "../monitors/system-resources.js";
import { TemperatureMonitor } from "../monitors/temperature.js";
import { GpuMonitor } from "../monitors/gpu.js";
import { BcacheMonitor } from "../monitors/bcache.js";
import { FileSystemMonitor } from "../monitors/filesystem.js";
import { ProcessMonitor } from "../monitors/process.js";
import { ActivityMonitor } from "../monitors/activity.js";
import {
  formatBytes,
  formatPercentage,
  formatTemperature,
  formatUptime,
  formatSpeed,
  colorize,
  colorizeTemperature,
} from "../utils/formatters.js";

const program = new Command();

program
  .name("system-monitor")
  .description("Local computer monitoring system")
  .version("1.0.0");

program
  .command("status")
  .description("Show system resource status")
  .option("-j, --json", "Output as JSON")
  .option("-r, --rocm-path <path>", "Path to rocm-smi")
  .action(async (options) => {
    const monitor = new SystemResourcesMonitor();
    const gpuMonitor = new GpuMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const [cpu, memory, disk, network, os, gpus] = await Promise.all([
      monitor.getCpuInfo(),
      monitor.getMemoryInfo(),
      monitor.getDiskInfo(),
      monitor.getNetworkInfo(),
      monitor.getOsInfo(),
      gpuMonitor.isRocmAvailable()
        ? gpuMonitor.getGpuInfo()
        : Promise.resolve([]),
    ]);

    if (options.json) {
      console.log(
        JSON.stringify({ cpu, memory, disk, network, os, gpus }, null, 2),
      );
      return;
    }

    console.log("\n=== System Information ===");
    console.log(`Hostname: ${os.hostname}`);
    console.log(`OS: ${os.distro} ${os.release} (${os.arch})`);
    console.log(`Uptime: ${formatUptime(os.uptime)}`);

    console.log("\n=== CPU ===");
    console.log(`Model: ${cpu.brand}`);
    console.log(`Cores: ${cpu.physicalCores} physical / ${cpu.cores} logical`);
    console.log(`Usage: ${colorize(cpu.usage, { warning: 70, critical: 90 })}`);
    if (cpu.temperature) {
      console.log(`Temperature: ${formatTemperature(cpu.temperature)}`);
    }

    console.log("\n=== Memory ===");
    console.log(`Total: ${memory.totalFormatted}`);
    console.log(
      `Used: ${memory.usedFormatted} (${formatPercentage(memory.usedPercent)})`,
    );
    console.log(`Free: ${memory.freeFormatted}`);
    console.log(`Available: ${memory.availableFormatted}`);

    console.log("\n=== Disk ===");
    for (const d of disk) {
      console.log(
        `${d.mount}: ${formatBytes(d.used)} / ${formatBytes(d.size)} (${formatPercentage(d.usedPercent)})`,
      );
    }

    console.log("\n=== Network ===");
    for (const n of network) {
      if (n.ip4) {
        console.log(
          `${n.iface}: ${n.ip4} (${formatSpeed(n.rxSec)} ↓ / ${formatSpeed(n.txSec)} ↑)`,
        );
      }
    }

    if (gpus.length > 0) {
      console.log("\n=== GPU (ROCm) ===");
      for (const gpu of gpus) {
        console.log(`${gpu.name}:`);
        console.log(`  Temperature: ${formatTemperature(gpu.temperature)}`);
        console.log(
          `  Usage: ${gpu.usage !== null ? formatPercentage(gpu.usage) : "N/A"}`,
        );
        if (gpu.memoryTotal) {
          console.log(
            `  Memory: ${formatBytes(gpu.memoryUsed ?? 0)} / ${formatBytes(gpu.memoryTotal)} (${formatPercentage(gpu.memoryPercent ?? 0)})`,
          );
        }
        if (gpu.power) {
          console.log(`  Power: ${gpu.power}W`);
        }
      }
    }

    console.log("");
  });

program
  .command("dashboard")
  .description("Show all system information in one view")
  .option("-j, --json", "Output as JSON")
  .option("-r, --rocm-path <path>", "Path to rocm-smi")
  .action(async (options) => {
    const sysMonitor = new SystemResourcesMonitor();
    const tempMonitor = new TemperatureMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const gpuMonitor = new GpuMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const bcacheMonitor = new BcacheMonitor();
    const procMonitor = new ProcessMonitor();

    const [sys, temp, gpus, bcaches, procStats, hwmonSensors] =
      await Promise.all([
        sysMonitor.getAll(),
        tempMonitor.getAll(),
        gpuMonitor.isRocmAvailable()
          ? gpuMonitor.getGpuInfo()
          : Promise.resolve([]),
        bcacheMonitor.isAvailable()
          ? bcacheMonitor.getAll()
          : Promise.resolve([]),
        procMonitor.getProcessStats(),
        tempMonitor.getAllHwmonSensors(),
      ]);

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            system: sys,
            temperature: temp,
            gpu: gpus,
            bcache: bcaches,
            processStats: procStats,
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log("═══════════════════════════════════════════════════════════");
    console.log("                    SYSTEM MONITOR DASHBOARD               ");
    console.log("═══════════════════════════════════════════════════════════");

    console.log("\n【系统信息】");
    console.log(`  主机名: ${sys.os.hostname}`);
    console.log(`  系统: ${sys.os.distro} ${sys.os.release} (${sys.os.arch})`);
    console.log(`  运行时间: ${formatUptime(sys.os.uptime)}`);

    console.log("\n【CPU】");
    console.log(`  型号: ${sys.cpu.brand}`);
    console.log(
      `  核心: ${sys.cpu.physicalCores} 物理 / ${sys.cpu.cores} 逻辑`,
    );
    console.log(
      `  使用率: ${colorize(sys.cpu.usage, { warning: 70, critical: 90 })}`,
    );

    console.log("\n【内存】");
    console.log(`  总计: ${sys.memory.totalFormatted}`);
    console.log(
      `  已用: ${sys.memory.usedFormatted} (${formatPercentage(sys.memory.usedPercent)})`,
    );
    console.log(`  可用: ${sys.memory.availableFormatted}`);

    console.log("\n【磁盘】");
    for (const d of sys.disk) {
      if (
        d.mount === "/" ||
        d.mount.startsWith("/dev") ||
        d.mount.startsWith("/sys")
      )
        continue;
      console.log(
        `  ${d.mount}: ${formatBytes(d.used)} / ${formatBytes(d.size)} (${formatPercentage(d.usedPercent)})`,
      );
    }

    console.log("\n【网络】");
    for (const n of sys.network) {
      if (n.ip4) {
        console.log(
          `  ${n.iface}: ${n.ip4} (${formatSpeed(n.rxSec)} ↓ / ${formatSpeed(n.txSec)} ↑)`,
        );
      }
    }

    console.log("\n【GPU (ROCm)】");
    if (gpus.length > 0) {
      for (const gpu of gpus) {
        console.log(`  ${gpu.name}:`);
        console.log(
          `    使用率: ${gpu.usage !== null ? formatPercentage(gpu.usage) : "N/A"}`,
        );
        if (gpu.memoryTotal) {
          console.log(
            `    内存: ${formatBytes(gpu.memoryUsed ?? 0)} / ${formatBytes(gpu.memoryTotal)} (${formatPercentage(gpu.memoryPercent ?? 0)})`,
          );
        }
        if (gpu.power) console.log(`    功耗: ${gpu.power}W`);
      }
    } else {
      console.log("  无 ROCm GPU");
    }

    console.log("\n【温度】");
    if (hwmonSensors.length > 0) {
      for (const sensor of hwmonSensors) {
        console.log(
          `  ${sensor.device} (${sensor.name}): ${colorizeTemperature(sensor.temperature)}`,
        );
      }
    } else {
      console.log(`  CPU: ${formatTemperature(temp.cpu)}`);
      if (temp.cpuCores.length > 0) {
        console.log(
          `  CPU 核心: ${temp.cpuCores.map(formatTemperature).join(", ")}`,
        );
      }
      if (temp.gpu.length > 0) {
        console.log(`  GPU: ${temp.gpu.map(formatTemperature).join(", ")}`);
      }
    }

    console.log("\n【Bcache】");
    if (bcaches.length > 0) {
      for (const bc of bcaches) {
        const stats = bc.stats.fiveMinute;
        console.log(`  ${bc.backingDevice} (${bc.label}):`);
        console.log(`    缓存命中率: ${stats.cacheHitRatio}%`);
        console.log(
          `    命中: ${stats.cacheHits.toLocaleString()} / 未命中: ${stats.cacheMisses.toLocaleString()}`,
        );
        console.log(`    状态: ${bc.state}`);
      }
    } else {
      console.log("  无 Bcache 设备");
    }

    console.log("\n【进程】");
    console.log(`  总进程: ${procStats.total}`);
    console.log(`  运行中: ${procStats.running} / 休眠: ${procStats.sleeping}`);

    console.log(
      "\n═══════════════════════════════════════════════════════════",
    );
    console.log("");
  });

program
  .command("temp")
  .description("Show hardware temperatures")
  .option("-j, --json", "Output as JSON")
  .option("-r, --rocm-path <path>", "Path to rocm-smi")
  .action(async (options) => {
    const monitor = new TemperatureMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const [temp, hwmonSensors] = await Promise.all([
      monitor.getAll(),
      monitor.getAllHwmonSensors(),
    ]);

    if (options.json) {
      console.log(JSON.stringify({ ...temp, hwmonSensors }, null, 2));
      return;
    }

    console.log("\n=== Temperature ===");
    if (hwmonSensors.length > 0) {
      for (const sensor of hwmonSensors) {
        console.log(
          `${sensor.device} (${sensor.name}): ${colorizeTemperature(sensor.temperature)}`,
        );
      }
    } else {
      console.log(`CPU: ${formatTemperature(temp.cpu)}`);
      if (temp.cpuCores.length > 0) {
        console.log(
          `CPU Cores: ${temp.cpuCores.map(formatTemperature).join(", ")}`,
        );
      }
      if (temp.gpu.length > 0) {
        console.log(`GPU: ${temp.gpu.map(formatTemperature).join(", ")}`);
      }
      if (temp.disk.length > 0) {
        console.log(`Disk: ${temp.disk.map(formatTemperature).join(", ")}`);
      }
      if (temp.memory !== null) {
        console.log(`Memory: ${formatTemperature(temp.memory)}`);
      }
    }
    console.log("");
  });

program
  .command("gpu")
  .description("Show GPU information (ROCm)")
  .option("-j, --json", "Output as JSON")
  .option("-r, --rocm-path <path>", "Path to rocm-smi")
  .action(async (options) => {
    const monitor = new GpuMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const gpus = await monitor.getGpuInfo();

    if (options.json) {
      console.log(
        JSON.stringify(
          { gpus, rocmAvailable: monitor.isRocmAvailable() },
          null,
          2,
        ),
      );
      return;
    }

    console.log("\n=== GPU (ROCm) ===");
    if (!monitor.isRocmAvailable()) {
      console.log("ROCm not available. Install ROCm or specify --rocm-path");
      console.log("");
      return;
    }

    for (const gpu of gpus) {
      console.log(`\nGPU ${gpu.index}: ${gpu.name}`);
      console.log(`  Temperature: ${formatTemperature(gpu.temperature)}`);
      console.log(
        `  Usage: ${gpu.usage !== null ? formatPercentage(gpu.usage) : "N/A"}`,
      );
      console.log(
        `  Memory: ${gpu.memoryUsed !== null ? formatBytes(gpu.memoryUsed) : "N/A"} / ${gpu.memoryTotal !== null ? formatBytes(gpu.memoryTotal) : "N/A"} (${gpu.memoryPercent !== null ? formatPercentage(gpu.memoryPercent) : "N/A"})`,
      );
      console.log(`  Power: ${gpu.power !== null ? `${gpu.power}W` : "N/A"}`);
      console.log(
        `  Fan: ${gpu.fanSpeed !== null ? `${gpu.fanSpeed}%` : "N/A"}`,
      );
      console.log(
        `  Clock: ${gpu.clockCore !== null ? `${gpu.clockCore} MHz` : "N/A"} (Core) / ${gpu.clockMemory !== null ? `${gpu.clockMemory} MHz` : "N/A"} (Memory)`,
      );
      console.log(
        `  Voltage: ${gpu.voltage !== null ? `${gpu.voltage}mV` : "N/A"}`,
      );
    }
    console.log("");
  });

program
  .command("processes")
  .description("Show top processes by CPU usage")
  .option("-l, --limit <number>", "Number of processes to show")
  .option("-j, --json", "Output as JSON")
  .action(async (options) => {
    const monitor = new ProcessMonitor();
    const limit = parseInt(options.limit || "10", 10);
    const processes = await monitor.getProcessList(limit);
    const stats = await monitor.getProcessStats();

    if (options.json) {
      console.log(JSON.stringify({ processes, stats }, null, 2));
      return;
    }

    console.log("\n=== Processes ===");
    console.log(
      `Total: ${stats.total} | Running: ${stats.running} | Sleeping: ${stats.sleeping}`,
    );
    console.log("");
    console.log("PID      CPU%    MEM%    NAME");
    console.log("-".repeat(40));
    for (const p of processes) {
      console.log(
        `${p.pidFormatted} ${p.cpuFormatted} ${p.memoryFormatted} ${p.name}`,
      );
    }
    console.log("");
  });

program
  .command("watch")
  .description("Watch system resources continuously")
  .option("-i, --interval <ms>", "Update interval in milliseconds")
  .option("-r, --rocm-path <path>", "Path to rocm-smi")
  .action(async (options) => {
    const sysMonitor = new SystemResourcesMonitor();
    const gpuMonitor = new GpuMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const bcacheMonitor = new BcacheMonitor();
    const tempMonitor = new TemperatureMonitor(
      options.rocmPath || "/opt/rocm/bin/rocm-smi",
    );
    const interval = parseInt(options.interval || "5000", 10);

    console.log(
      `Watching system resources (interval: ${interval}ms). Press Ctrl+C to stop.`,
    );

    const display = async () => {
      const [resources, gpus, bcaches, hwmonSensors] = await Promise.all([
        sysMonitor.getAll(),
        gpuMonitor.isRocmAvailable()
          ? gpuMonitor.getGpuInfo()
          : Promise.resolve([]),
        bcacheMonitor.isAvailable()
          ? bcacheMonitor.getAll()
          : Promise.resolve([]),
        tempMonitor.getAllHwmonSensors(),
      ]);

      console.clear();
      console.log(`Last updated: ${new Date().toLocaleTimeString()}`);

      console.log(
        `\nCPU: ${colorize(resources.cpu.usage, { warning: 70, critical: 90 })}`,
      );

      console.log(
        `Mem: ${colorize(resources.memory.usedPercent, { warning: 70, critical: 90 })} (${resources.memory.usedFormatted}/${resources.memory.totalFormatted})`,
      );

      if (hwmonSensors.length > 0) {
        for (const sensor of hwmonSensors) {
          console.log(
            `  ${sensor.device} (${sensor.name}): ${colorizeTemperature(sensor.temperature)}`,
          );
        }
      } else if (resources.cpu.temperature) {
        console.log(`  ${colorizeTemperature(resources.cpu.temperature)}`);
      }

      if (gpus.length > 0) {
        const gpu = gpus[0];
        console.log(
          `GPU: ${gpu.name} | ${formatPercentage(gpu.usage ?? 0)} | ${gpu.power ? gpu.power + "W" : "N/A"}`,
        );
      }

      if (bcaches.length > 0) {
        const bc = bcaches[0];
        const stats = bc.stats.fiveMinute;
        console.log(
          `Bcache: ${bc.backingDevice} | Hit Ratio: ${stats.cacheHitRatio}%`,
        );
      }

      if (resources.disk.length > 0) {
        const diskInfo = resources.disk[0];
        console.log(`Disk: ${formatPercentage(diskInfo.usedPercent)}`);
      }
    };

    setInterval(display, interval);
    await display();
  });

program
  .command("screenshot")
  .description("Take a screenshot")
  .option("-o, --output <path>", "Output file path")
  .action(async (options) => {
    const monitor = new ActivityMonitor();
    const filepath = await monitor.takeScreenshot({
      outputDir: options.output ? path.dirname(options.output) : undefined,
    });
    console.log(`Screenshot saved to: ${filepath}`);
  });

program
  .command("watch-files")
  .description("Watch filesystem for changes")
  .option("-p, --paths <paths>", "Paths to watch (comma-separated)")
  .action(async (options) => {
    const paths = options.paths ? options.paths.split(",") : ["."];
    const monitor = new FileSystemMonitor();

    console.log(`Watching: ${paths.join(", ")}`);
    console.log("Press Ctrl+C to stop.\n");

    monitor.watch({ paths });

    monitor.on("change", (event) => {
      console.log(
        `[${new Date().toLocaleTimeString()}] ${event.type}: ${event.path}`,
      );
    });

    monitor.on("error", (err) => {
      console.error("Error:", err);
    });

    process.on("SIGINT", async () => {
      await monitor.close();
      process.exit(0);
    });
  });

program
  .command("bcache")
  .description("Show bcache statistics")
  .option("-j, --json", "Output as JSON")
  .option("-p, --period <period>", "Stats period: 5min, hour, day, total")
  .action(async (options) => {
    const monitor = new BcacheMonitor();
    const bcaches = await monitor.getAll();

    if (options.json) {
      console.log(
        JSON.stringify(
          { bcache: bcaches, available: monitor.isAvailable() },
          null,
          2,
        ),
      );
      return;
    }

    if (!monitor.isAvailable()) {
      console.log("bcache is not available on this system.");
      return;
    }

    const period = (options.period as string) || "5min";

    console.log("\n=== Bcache ===\n");
    for (const bc of bcaches) {
      console.log(`Backing Device: ${bc.backingDevice}`);
      console.log(`Label: ${bc.label}`);
      console.log(`UUID: ${bc.uuid}`);
      console.log(`State: ${bc.state}`);
      console.log(`Dirty Data: ${bc.dirtyData}`);

      let stats = bc.stats.fiveMinute;
      if (period === "hour") stats = bc.stats.hour;
      else if (period === "day") stats = bc.stats.day;
      else if (period === "total") stats = bc.stats.total;

      console.log(`\nStats (${period}):`);
      console.log(`  Cache Hits: ${stats.cacheHits.toLocaleString()}`);
      console.log(`  Cache Misses: ${stats.cacheMisses.toLocaleString()}`);
      console.log(`  Hit Ratio: ${stats.cacheHitRatio}%`);
      console.log(`  Bypassed: ${formatBytes(stats.bypassed)}`);
      console.log(`  Bypass Hits: ${stats.cacheBypassHits.toLocaleString()}`);
      console.log(
        `  Bypass Misses: ${stats.cacheBypassMisses.toLocaleString()}`,
      );
      console.log("");
    }
  });

program.parse();
