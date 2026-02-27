import * as si from "systeminformation";

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: number;
  memory: number;
  memoryRss: number;
  memoryPercent: number;
  state: string;
  user: string;
  command: string;
  started: string;
  pidFormatted: string;
  cpuFormatted: string;
  memoryFormatted: string;
}

export interface ProcessStats {
  total: number;
  running: number;
  sleeping: number;
  stopped: number;
  zombie: number;
}

export class ProcessMonitor {
  async getProcessList(limit: number = 10): Promise<ProcessInfo[]> {
    const processes = await si.processes();
    const memTotal = (await si.mem()).total;

    return processes.list
      .sort((a, b) => b.cpu - a.cpu)
      .slice(0, limit)
      .map((p) => ({
        pid: p.pid,
        name: p.name,
        cpu: p.cpu,
        memory: p.mem,
        memoryRss: (p as { memRss?: number }).memRss ?? 0,
        memoryPercent:
          (((p as { memRss?: number }).memRss ?? 0) / memTotal) * 100,
        state: p.state,
        user: p.user,
        command: p.command,
        started: p.started,
        pidFormatted: p.pid.toString().padStart(6, " "),
        cpuFormatted: `${p.cpu.toFixed(1)}%`.padStart(6, " "),
        memoryFormatted: `${p.mem.toFixed(1)}%`.padStart(6, " "),
      }));
  }

  async getProcessStats(): Promise<ProcessStats> {
    const processes = await si.processes();
    return {
      total: processes.all,
      running: processes.running,
      sleeping: processes.sleeping,
      stopped: (processes as { stopped?: number }).stopped ?? 0,
      zombie: (processes as { zombie?: number }).zombie ?? 0,
    };
  }

  async findProcess(name: string): Promise<ProcessInfo[]> {
    const processes = await si.processes();
    const memTotal = (await si.mem()).total;
    const lowerName = name.toLowerCase();

    return processes.list
      .filter(
        (p) =>
          p.name.toLowerCase().includes(lowerName) ||
          p.command.toLowerCase().includes(lowerName),
      )
      .map((p) => ({
        pid: p.pid,
        name: p.name,
        cpu: p.cpu,
        memory: p.mem,
        memoryRss: (p as { memRss?: number }).memRss ?? 0,
        memoryPercent:
          (((p as { memRss?: number }).memRss ?? 0) / memTotal) * 100,
        state: p.state,
        user: p.user,
        command: p.command,
        started: p.started,
        pidFormatted: p.pid.toString().padStart(6, " "),
        cpuFormatted: `${p.cpu.toFixed(1)}%`.padStart(6, " "),
        memoryFormatted: `${p.mem.toFixed(1)}%`.padStart(6, " "),
      }));
  }

  async getServices(): Promise<si.Systeminformation.ServicesData[]> {
    return si.services("*");
  }

  async getService(
    name: string,
  ): Promise<si.Systeminformation.ServicesData | null> {
    const services = await si.services(name);
    return services[0] ?? null;
  }
}
