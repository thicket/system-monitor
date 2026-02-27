export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

export function formatPercentage(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatTemperature(temp: number | null): string {
  if (temp === null || temp === undefined) return "N/A";
  return `${temp.toFixed(1)}°C`;
}

export function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  return parts.join(" ") || "< 1m";
}

export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

export function formatSpeed(bytesPerSec: number): string {
  return `${formatBytes(bytesPerSec)}/s`;
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + "...";
}

export function colorize(
  value: number,
  thresholds: { warning: number; critical: number },
): string {
  if (value >= thresholds.critical) return `🔴 ${value.toFixed(1)}%`;
  if (value >= thresholds.warning) return `🟡 ${value.toFixed(1)}%`;
  return `🟢 ${value.toFixed(1)}%`;
}

export function colorizeTemperature(temp: number | null): string {
  if (temp === null || temp === undefined) return "N/A";
  if (temp >= 80) return `🔥🔥 ${temp.toFixed(1)}°C (CRITICAL!)`;
  if (temp >= 70) return `🔴 ${temp.toFixed(1)}°C (WARNING!)`;
  if (temp >= 60) return `🟡 ${temp.toFixed(1)}°C`;
  return `🟢 ${temp.toFixed(1)}°C`;
}
