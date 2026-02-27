declare module "screenshot-desktop" {
  interface ScreenshotOptions {
    format?: "png" | "jpg";
    screen?: number;
    dst?: string;
  }

  function screenshot(options?: ScreenshotOptions): Promise<Buffer | string>;
  export = screenshot;
}
