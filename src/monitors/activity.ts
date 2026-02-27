import { EventEmitter } from "events";
import screenshot from "screenshot-desktop";
import * as path from "path";
import * as fs from "fs";

export interface ActivityEvent {
  type: "keyboard" | "mouse" | "screenshot";
  timestamp: number;
  data?: Record<string, unknown>;
}

export interface ScreenshotOptions {
  format?: "png" | "jpg";
  outputDir?: string;
  filename?: string;
}

interface UiohookNapi {
  on(event: string, callback: () => void): void;
  start(): void;
  stop(): void;
}

export class ActivityMonitor extends EventEmitter {
  private isCapturingKeyboard: boolean = false;
  private isCapturingMouse: boolean = false;
  private keyCount: number = 0;
  private mouseClickCount: number = 0;
  private mouseMoveCount: number = 0;
  private lastActivityTime: number = Date.now();
  private uiohook: UiohookNapi | null = null;

  constructor() {
    super();
  }

  async startKeyboardMonitor(): Promise<void> {
    if (this.isCapturingKeyboard) return;

    try {
      const mod = await import("uiohook-napi");
      const uiohook = mod.uIOhook as UiohookNapi;
      this.uiohook = uiohook;

      uiohook.on("keydown", () => {
        this.keyCount++;
        this.lastActivityTime = Date.now();
        this.emit("keyboard", {
          type: "keyboard",
          timestamp: Date.now(),
          data: { keyCount: this.keyCount },
        });
      });

      uiohook.start();
      this.isCapturingKeyboard = true;
    } catch (error) {
      this.emit(
        "error",
        new Error(`Failed to start keyboard monitor: ${error}`),
      );
    }
  }

  async startMouseMonitor(): Promise<void> {
    if (this.isCapturingMouse) return;

    try {
      if (!this.uiohook) {
        const mod = await import("uiohook-napi");
        this.uiohook = mod.uIOhook as UiohookNapi;
      }

      this.uiohook!.on("mousedown", () => {
        this.mouseClickCount++;
        this.lastActivityTime = Date.now();
        this.emit("mouse", {
          type: "mouse",
          timestamp: Date.now(),
          data: { event: "click", clickCount: this.mouseClickCount },
        });
      });

      this.uiohook!.on("mousemove", () => {
        this.mouseMoveCount++;
        this.lastActivityTime = Date.now();
      });

      if (!this.isCapturingKeyboard) {
        this.uiohook!.start();
      }
      this.isCapturingMouse = true;
    } catch (error) {
      this.emit("error", new Error(`Failed to start mouse monitor: ${error}`));
    }
  }

  async takeScreenshot(options: ScreenshotOptions = {}): Promise<string> {
    const { format = "png", outputDir = "./screenshots", filename } = options;

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const name = filename || `screenshot_${Date.now()}`;
    const ext = format === "jpg" ? "jpg" : "png";
    const filepath = path.join(outputDir, `${name}.${ext}`);

    const img = await screenshot({ format, dst: filepath });
    const savedPath = typeof img === "string" ? img : filepath;

    const event: ActivityEvent = {
      type: "screenshot",
      timestamp: Date.now(),
      data: { path: savedPath },
    };
    this.emit("screenshot", event);

    return savedPath;
  }

  getKeyCount(): number {
    return this.keyCount;
  }

  getMouseClickCount(): number {
    return this.mouseClickCount;
  }

  getMouseMoveCount(): number {
    return this.mouseMoveCount;
  }

  getLastActivityTime(): number {
    return this.lastActivityTime;
  }

  getIdleTime(): number {
    return Date.now() - this.lastActivityTime;
  }

  resetCounts(): void {
    this.keyCount = 0;
    this.mouseClickCount = 0;
    this.mouseMoveCount = 0;
  }

  async stop(): Promise<void> {
    if (this.uiohook) {
      try {
        this.uiohook.stop();
      } catch {
        // ignore
      }
      this.uiohook = null;
    }
    this.isCapturingKeyboard = false;
    this.isCapturingMouse = false;
  }
}
