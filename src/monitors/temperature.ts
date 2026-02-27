import * as fs from "fs";
import * as path from "path";
import * as si from "systeminformation";
import { GpuMonitor } from "./gpu.js";

export interface TemperatureInfo {
  cpu: number | null;
  cpuCores: (number | null)[];
  gpu: (number | null)[];
  disk: (number | null)[];
  memory: number | null;
  battery?: number | null;
  timestamp: number;
}

export interface TemperatureReadings {
  main: number | null;
  max: number | null;
  cores: (number | null)[];
}

export interface HwmonSensor {
  device: string;
  name: string;
  temperature: number;
}

export class TemperatureMonitor {
  private gpuMonitor: GpuMonitor;

  constructor(rocmPath?: string) {
    this.gpuMonitor = new GpuMonitor(rocmPath);
  }

  async getCpuTemperature(): Promise<TemperatureReadings> {
    const temp = await si.cpuTemperature();
    return {
      main: temp.main ?? null,
      max: temp.max ?? null,
      cores: temp.cores ?? [],
    };
  }

  async getGpuTemperature(): Promise<(number | null)[]> {
    if (this.gpuMonitor.isRocmAvailable()) {
      try {
        const gpus = await this.gpuMonitor.getGpuInfo();
        return gpus.map((g) => g.temperature);
      } catch {
        return [];
      }
    }

    try {
      const graphics = await si.graphics();
      return graphics.controllers.map((c) => {
        if (c.temperatureGpu !== undefined && c.temperatureGpu !== null) {
          return c.temperatureGpu;
        }
        return null;
      });
    } catch {
      return [];
    }
  }

  async getDiskTemperature(): Promise<(number | null)[]> {
    try {
      const diskTemp = await si.diskLayout();
      return diskTemp.map((d) => {
        if (d.temperature !== undefined && d.temperature !== null) {
          return d.temperature;
        }
        return null;
      });
    } catch {
      return [];
    }
  }

  async getMemoryTemperature(): Promise<number | null> {
    try {
      const mem = await si.mem();
      if ((mem as { controllerTemp?: number }).controllerTemp) {
        return (mem as { controllerTemp?: number }).controllerTemp ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getBatteryTemperature(): Promise<number | null> {
    try {
      const battery = await si.battery();
      if (
        battery.hasBattery &&
        (battery as { temperature?: number }).temperature
      ) {
        return (battery as { temperature?: number }).temperature ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getAll(): Promise<TemperatureInfo> {
    const [cpu, gpu, disk, memory, battery] = await Promise.all([
      this.getCpuTemperature(),
      this.getGpuTemperature(),
      this.getDiskTemperature(),
      this.getMemoryTemperature(),
      this.getBatteryTemperature().catch(() => null),
    ]);

    return {
      cpu: cpu.main,
      cpuCores: cpu.cores,
      gpu,
      disk,
      memory,
      battery: battery ?? undefined,
      timestamp: Date.now(),
    };
  }

  formatTemperature(temp: number | null): string {
    if (temp === null) return "N/A";
    return `${temp.toFixed(1)}°C`;
  }

  async getAllHwmonSensors(): Promise<HwmonSensor[]> {
    const sensors: HwmonSensor[] = [];
    const hwmonPath = "/sys/class/hwmon";

    try {
      const entries = fs.readdirSync(hwmonPath);

      for (const entry of entries) {
        if (!entry.startsWith("hwmon")) continue;

        const devicePath = path.join(hwmonPath, entry);
        const namePath = path.join(devicePath, "name");

        try {
          const device = fs.readFileSync(namePath, "utf-8").trim();
          const tempFiles = fs
            .readdirSync(devicePath)
            .filter((f) => f.startsWith("temp") && f.endsWith("_input"));

          for (const tempFile of tempFiles) {
            const idx = tempFile.replace("temp", "").replace("_input", "");
            const labelPath = path.join(devicePath, `temp${idx}_label`);
            const inputPath = path.join(devicePath, `temp${idx}_input`);

            try {
              const label = fs.existsSync(labelPath)
                ? fs.readFileSync(labelPath, "utf-8").trim()
                : `temp${idx}`;
              const value = parseInt(
                fs.readFileSync(inputPath, "utf-8").trim(),
                10,
              );

              if (!isNaN(value)) {
                sensors.push({
                  device,
                  name: label,
                  temperature: value / 1000,
                });
              }
            } catch {
              // Skip this sensor
            }
          }
        } catch {
          // Skip this device
        }
      }
    } catch {
      // hwmon not available
    }

    return sensors;
  }
}
