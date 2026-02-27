import { execSync, ExecSyncOptions } from "child_process";
import { existsSync } from "fs";

export interface GpuInfo {
  index: number;
  name: string;
  temperature: number | null;
  temperatureJunction: number | null;
  temperatureMemory: number | null;
  usage: number | null;
  memoryUsed: number | null;
  memoryTotal: number | null;
  memoryPercent: number | null;
  power: number | null;
  fanSpeed: number | null;
  clockCore: number | null;
  clockMemory: number | null;
  voltage: number | null;
}

export interface RocmDevice {
  id: string;
  name: string;
  bus: string;
  vram: string;
}

const ROCM_PATH = "/opt/rocm/bin/rocm-smi";

export class GpuMonitor {
  private rocmSmiPath: string;
  private useRocm: boolean;

  constructor(rocmPath?: string) {
    this.rocmSmiPath = rocmPath || ROCM_PATH;
    this.useRocm = existsSync(this.rocmSmiPath);
  }

  private execRocmSmi(args: string[]): string | null {
    if (!this.useRocm) return null;
    try {
      const opts: ExecSyncOptions = {
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      };
      return execSync([this.rocmSmiPath, ...args].join(" "), opts) as string;
    } catch {
      return null;
    }
  }

  private parseGpuFromProductName(output: string): Map<number, string> {
    const gpuNames = new Map<number, string>();
    const lines = output.split("\n");
    let currentGpu = -1;

    for (const line of lines) {
      const gpuMatch = line.match(/GPU\[(\d+)\]/);
      if (gpuMatch) {
        currentGpu = parseInt(gpuMatch[1], 10);
      }
      if (currentGpu >= 0 && line.includes("Card Series:")) {
        const nameMatch = line.match(/Card Series:\s*(.+)$/);
        if (nameMatch) {
          gpuNames.set(currentGpu, nameMatch[1].trim());
        }
      }
    }

    return gpuNames;
  }

  async getRocmDevices(): Promise<RocmDevice[]> {
    const output = this.execRocmSmi([
      "--showid",
      "--showbus",
      "--showdriverversion",
    ]);
    if (!output) return [];

    const devices: RocmDevice[] = [];
    const lines = output.split("\n");
    let currentGpu = -1;

    for (const line of lines) {
      const gpuMatch = line.match(/GPU\[(\d+)\]/);
      if (gpuMatch) {
        currentGpu = parseInt(gpuMatch[1], 10);
        devices.push({
          id: currentGpu.toString(),
          name: `GPU ${currentGpu}`,
          bus: "",
          vram: "",
        });
      }
    }

    return devices;
  }

  private parseRocmValue(
    output: string,
    gpuIndex: number,
    patterns: string[],
  ): number | null {
    if (!output) return null;
    const lines = output.split("\n");
    let currentGpu = -1;

    for (const line of lines) {
      const gpuMatch = line.match(/GPU\[(\d+)\]/);
      if (gpuMatch) {
        currentGpu = parseInt(gpuMatch[1], 10);
      }
      if (currentGpu === gpuIndex) {
        for (const pattern of patterns) {
          if (line.includes(pattern)) {
            const match = line.match(/:\s*\d+:\s*\((\d+)(\w+)\)/);
            if (match) {
              const num = parseFloat(match[1]);
              if (!isNaN(num)) {
                const unit = match[2]?.toLowerCase();
                if (unit === "mhz") return num;
                if (unit === "ghz") return num * 1000;
                return num;
              }
            }
            const simpleMatch = line.match(/:\s*(\d+\.?\d*)\s*([MGmg]hz)?/);
            if (simpleMatch) {
              const num = parseFloat(simpleMatch[1]);
              if (!isNaN(num)) {
                const unit = simpleMatch[2]?.toLowerCase();
                if (unit === "mhz") return num;
                if (unit === "ghz") return num * 1000;
                return num;
              }
            }
          }
        }
      }
    }
    return null;
  }

  private parseMemoryInfo(output: string | null): {
    used: number | null;
    total: number | null;
  } {
    if (!output) return { used: null, total: null };
    const lines = output.split("\n");
    let used: number | null = null;
    let total: number | null = null;

    for (const line of lines) {
      const usedMatch = line.match(/VRAM Total Used Memory.*?:\s*(\d+)/);
      const totalMatch = line.match(/VRAM Total Memory.*?:\s*(\d+)/);

      if (usedMatch) {
        used = parseInt(usedMatch[1], 10);
      }
      if (totalMatch) {
        total = parseInt(totalMatch[1], 10);
      }
    }
    return { used, total };
  }

  async getGpuInfo(): Promise<GpuInfo[]> {
    const gpus: GpuInfo[] = [];

    if (!this.useRocm) {
      return gpus;
    }

    const productNameOutput = this.execRocmSmi(["--showproductname"]);
    const tempOutput = this.execRocmSmi(["-t"]);
    const usageOutput = this.execRocmSmi(["-u"]);
    const memOutput = this.execRocmSmi(["--showmeminfo", "vram"]);
    const powerOutput = this.execRocmSmi(["-P"]);
    const fanOutput = this.execRocmSmi(["-f"]);
    const clockOutput = this.execRocmSmi(["-c"]);
    const voltageOutput = this.execRocmSmi(["--showvoltage"]);

    const gpuNames = productNameOutput
      ? this.parseGpuFromProductName(productNameOutput)
      : new Map();

    const gpuIndices = new Set<number>();
    const outputs = [
      productNameOutput,
      tempOutput,
      usageOutput,
      memOutput,
      powerOutput,
      fanOutput,
      clockOutput,
      voltageOutput,
    ];
    for (const output of outputs) {
      if (output) {
        const lines = output.split("\n");
        for (const line of lines) {
          const gpuMatch = line.match(/GPU\[(\d+)\]/);
          if (gpuMatch) {
            gpuIndices.add(parseInt(gpuMatch[1], 10));
          }
        }
      }
    }

    for (const index of gpuIndices) {
      const memInfo = this.parseMemoryInfo(memOutput);
      const gpuName = gpuNames.get(index) || `GPU ${index}`;

      const tempEdge = this.parseRocmValue(tempOutput!, index, ["Sensor edge"]);
      const tempJunction = this.parseRocmValue(tempOutput!, index, [
        "Sensor junction",
      ]);
      const tempMemory = this.parseRocmValue(tempOutput!, index, [
        "Sensor memory",
      ]);

      const clockSclk = this.parseRocmValue(clockOutput!, index, ["sclk"]);
      const clockMclk = this.parseRocmValue(clockOutput!, index, ["mclk"]);

      gpus.push({
        index,
        name: gpuName,
        temperature: tempEdge ?? tempJunction,
        temperatureJunction: tempJunction,
        temperatureMemory: tempMemory,
        usage: this.parseRocmValue(usageOutput!, index, ["GPU use"]),
        memoryUsed: memInfo.used,
        memoryTotal: memInfo.total,
        memoryPercent:
          memInfo.used && memInfo.total
            ? (memInfo.used / memInfo.total) * 100
            : null,
        power: this.parseRocmValue(powerOutput!, index, [
          "Average Graphics Package Power",
        ]),
        fanSpeed: this.parseRocmValue(fanOutput!, index, ["Current Fan Speed"]),
        clockCore: clockSclk,
        clockMemory: clockMclk,
        voltage: this.parseRocmValue(voltageOutput!, index, ["Voltage"]),
      });
    }

    return gpus;
  }

  isRocmAvailable(): boolean {
    return this.useRocm;
  }
}
