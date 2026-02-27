import * as si from "systeminformation";

export interface CpuInfo {
  manufacturer: string;
  brand: string;
  speed: number;
  cores: number;
  physicalCores: number;
  performanceCores: number;
  efficiencyCores: number;
  usage: number;
  load: number[];
  temperature?: number;
}

export interface MemoryInfo {
  total: number;
  used: number;
  free: number;
  available: number;
  usedPercent: number;
  totalFormatted: string;
  usedFormatted: string;
  freeFormatted: string;
  availableFormatted: string;
  swapTotal: number;
  swapUsed: number;
  swapFree: number;
  swapUsedPercent: number;
}

export interface DiskInfo {
  name: string;
  mount: string;
  type: string;
  size: number;
  used: number;
  available: number;
  usedPercent: number;
  inodes: number;
  inodesUsed: number;
  inodesFree: number;
  inodesUsedPercent: number;
}

export interface NetworkInfo {
  iface: string;
  ip4: string;
  ip6: string;
  mac: string;
  type: string;
  speed: number;
  rxSec: number;
  txSec: number;
  rxBytes: number;
  txBytes: number;
}

export interface SystemResources {
  cpu: CpuInfo;
  memory: MemoryInfo;
  disk: DiskInfo[];
  network: NetworkInfo[];
  os: {
    platform: string;
    distro: string;
    release: string;
    arch: string;
    hostname: string;
    uptime: number;
  };
  timestamp: number;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export class SystemResourcesMonitor {
  private lastNetworkStats: Array<{
    iface: string;
    rx_bytes: number;
    tx_bytes: number;
  }> | null = null;
  private lastNetworkTime: number = 0;

  async getCpuInfo(): Promise<CpuInfo> {
    const [cpu, load, temp] = await Promise.all([
      si.cpu(),
      si.currentLoad(),
      si.cpuTemperature(),
    ]);

    return {
      manufacturer: cpu.manufacturer,
      brand: cpu.brand,
      speed: cpu.speed,
      cores: cpu.cores,
      physicalCores: cpu.physicalCores,
      performanceCores:
        (cpu as { performanceCores?: number }).performanceCores ?? 0,
      efficiencyCores:
        (cpu as { efficiencyCores?: number }).efficiencyCores ?? 0,
      usage: load.currentLoad,
      load: load.cpus.map((c) => c.load),
      temperature: temp.main ?? undefined,
    };
  }

  async getMemoryInfo(): Promise<MemoryInfo> {
    const mem = await si.mem();
    return {
      total: mem.total,
      used: mem.used,
      free: mem.free,
      available: mem.available,
      usedPercent: (mem.used / mem.total) * 100,
      totalFormatted: formatBytes(mem.total),
      usedFormatted: formatBytes(mem.used),
      freeFormatted: formatBytes(mem.free),
      availableFormatted: formatBytes(mem.available),
      swapTotal: mem.swaptotal,
      swapUsed: mem.swapused,
      swapFree: mem.swapfree,
      swapUsedPercent:
        mem.swaptotal > 0 ? (mem.swapused / mem.swaptotal) * 100 : 0,
    };
  }

  async getDiskInfo(): Promise<DiskInfo[]> {
    const disks = await si.fsSize();
    return disks.map((d) => ({
      name: d.fs,
      mount: d.mount,
      type: d.type,
      size: d.size,
      used: d.used,
      available: d.available,
      usedPercent: d.use,
      inodes: 0,
      inodesUsed: 0,
      inodesFree: 0,
      inodesUsedPercent: 0,
    }));
  }

  async getNetworkInfo(): Promise<NetworkInfo[]> {
    const [stats, ifaces] = await Promise.all([
      si.networkStats(),
      si.networkInterfaces(),
    ]);
    const now = Date.now();

    const ifaceMap = new Map(ifaces.map((i) => [i.iface, i]));

    const result: NetworkInfo[] = stats.map((s) => {
      let rxSec = 0;
      let txSec = 0;

      if (this.lastNetworkStats && this.lastNetworkTime > 0) {
        const lastStat = this.lastNetworkStats.find((l) => l.iface === s.iface);
        if (lastStat) {
          const timeDiff = (now - this.lastNetworkTime) / 1000;
          if (timeDiff > 0) {
            rxSec = (s.rx_bytes - lastStat.rx_bytes) / timeDiff;
            txSec = (s.tx_bytes - lastStat.tx_bytes) / timeDiff;
          }
        }
      }

      const ifaceInfo = ifaceMap.get(s.iface);

      return {
        iface: s.iface,
        ip4: ifaceInfo?.ip4 ?? "",
        ip6: ifaceInfo?.ip6 ?? "",
        mac: ifaceInfo?.mac ?? "",
        type: ifaceInfo?.type ?? "",
        speed: ifaceInfo?.speed ?? 0,
        rxSec,
        txSec,
        rxBytes: s.rx_bytes,
        txBytes: s.tx_bytes,
      };
    });

    this.lastNetworkStats = stats;
    this.lastNetworkTime = now;

    return result;
  }

  async getOsInfo() {
    const [osInfo, time] = await Promise.all([si.osInfo(), si.time()]);
    return {
      platform: osInfo.platform,
      distro: osInfo.distro,
      release: osInfo.release,
      arch: osInfo.arch,
      hostname: osInfo.hostname,
      uptime: time.uptime,
    };
  }

  async getAll(): Promise<SystemResources> {
    const [cpu, memory, disk, network, os] = await Promise.all([
      this.getCpuInfo(),
      this.getMemoryInfo(),
      this.getDiskInfo(),
      this.getNetworkInfo(),
      this.getOsInfo(),
    ]);

    return {
      cpu,
      memory,
      disk,
      network,
      os,
      timestamp: Date.now(),
    };
  }

  formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    return parts.join(" ") || "< 1m";
  }
}
