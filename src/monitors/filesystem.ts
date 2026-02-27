import chokidar, { FSWatcher } from "chokidar";
import { EventEmitter } from "events";

export interface FileChangeEvent {
  type: "add" | "change" | "unlink" | "addDir" | "unlinkDir";
  path: string;
  timestamp: number;
}

export interface WatcherConfig {
  paths: string[];
  options?: chokidar.WatchOptions;
}

export class FileSystemMonitor extends EventEmitter {
  private watcher: FSWatcher | null = null;
  private events: FileChangeEvent[] = [];
  private maxEvents: number = 1000;

  constructor() {
    super();
  }

  watch(config: WatcherConfig): void {
    this.close();

    const options: chokidar.WatchOptions = {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100,
      },
      ...config.options,
    };

    this.watcher = chokidar.watch(config.paths, options);

    this.watcher
      .on("add", (path) => this.handleEvent("add", path))
      .on("change", (path) => this.handleEvent("change", path))
      .on("unlink", (path) => this.handleEvent("unlink", path))
      .on("addDir", (path) => this.handleEvent("addDir", path))
      .on("unlinkDir", (path) => this.handleEvent("unlinkDir", path))
      .on("error", (error) => this.emit("error", error));
  }

  private handleEvent(type: FileChangeEvent["type"], path: string): void {
    const event: FileChangeEvent = {
      type,
      path,
      timestamp: Date.now(),
    };
    this.events.push(event);
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }
    this.emit("change", event);
  }

  getEvents(limit?: number): FileChangeEvent[] {
    if (limit && limit > 0) {
      return this.events.slice(-limit);
    }
    return [...this.events];
  }

  getEventsByType(type: FileChangeEvent["type"]): FileChangeEvent[] {
    return this.events.filter((e) => e.type === type);
  }

  getRecentChanges(seconds: number): FileChangeEvent[] {
    const cutoff = Date.now() - seconds * 1000;
    return this.events.filter((e) => e.timestamp >= cutoff);
  }

  clearEvents(): void {
    this.events = [];
  }

  async close(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  isWatching(): boolean {
    return this.watcher !== null;
  }

  getWatchedPaths(): string[] {
    if (!this.watcher) return [];
    const watched = this.watcher.getWatched();
    return Object.keys(watched);
  }
}
