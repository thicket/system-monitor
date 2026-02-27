# 2025-02-27 至 2025-02-28 工作總結

## 項目背景

system-monitor - 本地電腦監控系統，使用 TypeScript/Node.js 監控系統資源、GPU (ROCm)、Bcache、溫度、進程、文件系統和活動。

---

## 2025-02-27 完成的工作 (項目創建日)

### 1. 項目初始化
- 創建項目結構，使用 pnpm 管理
- 配置 TypeScript (ESM 模式)
- 配置 Vitest 測試框架
- 配置 tsdown 構建工具

### 2. 監控模組開發
創建以下監控模組 (`src/monitors/`)：

| 模組 | 功能 |
|-----|------|
| `system-resources.ts` | CPU、內存、磁盤、網絡監控 |
| `temperature.ts` | 硬件溫度監控 |
| `gpu.ts` | ROCm AMD GPU 監控 |
| `bcache.ts` | Bcache 緩存統計 |
| `filesystem.ts` | 文件/目錄變化監控 |
| `process.ts` | 進程和服務監控 |
| `activity.ts` | 鍵盤/鼠標活動、截屏 |

### 3. CLI 命令開發
創建以下命令 (`src/cli/index.ts`)：

| 命令 | 功能 |
|-----|------|
| `status` | 顯示系統資源狀態 |
| `dashboard` | 顯示所有系統信息的儀表板 |
| `temp` | 顯示硬件溫度 |
| `gpu` | 顯示 ROCm GPU 信息 |
| `bcache` | 顯示 Bcache 統計 |
| `processes` | 顯示進程列表 |
| `watch` | 持續監控資源 |
| `screenshot` | 截取螢幕截圖 |
| `watch-files` | 監控文件變化 |

### 4. 工具函數開發
- `formatBytes()` - 位元組格式化
- `formatPercentage()` - 百分比格式化
- `formatTemperature()` - 溫度格式化
- `formatUptime()` - 運行時間格式化
- `formatSpeed()` - 網速格式化
- `truncate()` - 字符串截斷
- `colorize()` - 百分比顏色警示

### 5. 測試開發
- 編寫 68 個單元測試
- 覆蓋所有監控模組
- 實現 ~77% 行覆蓋率

### 6. 問題修復
- 修復網絡信息顯示 (需要 networkInterfaces + networkStats)
- 修復 watch 命令包含 GPU 和 Bcache 顯示
- 修復 CLI 選項解析問題 (使用 `pnpm exec tsx`)

### 測試結果
- TypeScript: ✅ 通過
- Lint: ✅ 通過  
- Tests: 68/68 通過

---

## 2025-02-28 完成的工作

### 1. 溫度顏色警示功能
- **問題**: watch 命令使用 `formatTemperature()` 無法顯示溫度警告
- **解決**: 在 `formatters.ts` 添加 `colorizeTemperature()` 函數
  - 60°C = 🟡 警告
  - 70°C = 🔴 警告
  - 80°C = 🔥🔥 嚴重
- **導出**: 從 `utils/index.ts` 導出供 CLI 使用

### 2. 內存獨立顯示
- **問題**: 內存與 CPU 顯示在同一行，不夠醒目
- **解決**: 在 watch 命令中將內存顯示在單獨一行

### 3. hwmon 傳感器完整讀取 (重點經驗)
- **問題**: `systeminformation` 庫只返回溫度數值，不顯示設備名稱
  - 缺少 WiFi (30°C)、NVMe (30°C) 溫度
  - AMD GPU 有 3 個傳感器 (edge, junction, mem) 只顯示 1 個
  
- **解決**: 直接讀取 `/sys/class/hwmon/` 目錄
  ```bash
  # hwmon 設備結構
  /sys/class/hwmon/hwmon0/name → "nvme"
  /sys/class/hwmon/hwmon0/temp1_input → 30850 (millidegrees)
  /sys/class/hwmon/hwmon0/temp1_label → "Composite"
  ```

- **經驗**: 
  - `systeminformation` 是高層封裝，適合快速開發
  - 需要細粒度控制時，直接讀取 sysfs 是更可靠的方式
  - hwmon 是 Linux 標準硬件監控接口，穩定且廣泛支持

### 4. 修復 Dashboard 顯示問題
- **問題**: 
  - 溫度重複顯示 (CPU 區塊 + GPU 區塊 + 專門溫度區塊)
  - 每個 GPU 溫度只有一個值，不夠詳細
  
- **解決**: 
  - 移除 CPU/GPU 區塊中的溫度顯示
  - 統一在【溫度】區塊顯示所有 hwmon 傳感器
  - 從 dashboard 中移除 GPU 溫度 (因為會在 hwmon 顯示)

### 5. 優化 watch 命令顯示
- **問題**: 所有溫度傳感器顯示在同一行，難以閱讀
- **解決**: 每個傳感器獨立一行，統一前綴 2 空格

### 6. 文檔更新
- 添加 `dashboard` 命令
- 添加 hwmon 傳感器功能描述
- 更新測試覆蓋矩陣
- 添加程序化使用示例

---

## 技術經驗總結

### 1. Linux sysfs/hwmon 讀取
- `/sys/class/hwmon/` 是標準硬件監控接口
- 每個 hwmon 設備包含:
  - `name` - 設備名 (如 nvme, amdgpu, k10temp, iwlifi_1)
  - `temp*N_input` - 溫度值 (毫度)
  - `temp*N_label` - 溫度標籤 (如 Composite, edge, junction, mem)

### 2. 與 systeminformation 庫的關係
- `systeminformation.cpuTemperature()` 底層也是讀取 hwmon
- 但只返回聚合後的數據 (main, max, cores)
- 對於需要原始傳感器數據的場景，需直接訪問 sysfs

### 3. 溫度監控最佳實踐
- 使用 `colorizeTemperature()` 進行視覺警示
- 按設備分組顯示 (CPU/GPU/NVMe/WiFi)
- 每個傳感器獨立一行，兼容不同終端寬度

### 4. 項目架構設計經驗
- 參考 Clean Architecture 分層設計
- 使用策略模式實現監控模組
- 事件驅動用於實時監控 (filesystem, activity)
- 外部工具不可用時優雅降級

### 5. 測試策略
- 單元測試覆蓋核心邏輯
- 68 個測試達到 77% 覆蓋率
- 使用 Vitest + V8 覆蓋率

---

## 完整文件變更

### 項目初始化 (2025-02-27)
| 文件 | 說明 |
|-----|------|
| `package.json` | 項目配置 |
| `tsconfig.json` | TypeScript 配置 |
| `tsdown.config.ts` | 構建配置 |
| `vitest.config.ts` | 測試配置 |
| `src/monitors/*.ts` | 7 個監控模組 |
| `src/utils/*.ts` | 工具函數 |
| `src/cli/index.ts` | CLI 入口 |
| `tests/monitor.test.ts` | 68 個測試 |
| `README.md` | 項目文檔 |

### 功能完善 (2025-02-28)
| 文件 | 變更 |
|-----|------|
| `src/utils/formatters.ts` | 添加 `colorizeTemperature()` |
| `src/utils/index.ts` | 導出 `colorizeTemperature` |
| `src/monitors/temperature.ts` | 添加 `getAllHwmonSensors()` 方法 |
| `src/monitors/index.ts` | 導出 `HwmonSensor` 類型 |
| `src/cli/index.ts` | 更新 dashboard/temp/watch 命令 |
| `README.md` | 更新文檔 |

---
