# System Monitor 維護文檔

## 目錄

1. [項目概述](#項目概述)
2. [架構設計](#架構設計)
3. [功能列表與測試覆蓋](#功能列表與測試覆蓋)
4. [使用指南](#使用指南)
5. [調試指南](#調試指南)
6. [新增功能指南](#新增功能指南)
7. [代碼規範](#代碼規範)

---

## 項目概述

本地電腦監控系統，支援以下功能：

- **系統資源監控** - CPU、內存、磁盤、網絡
- **硬件溫度監控** - CPU、GPU、磁盤、內存、電池溫度，通過 hwmon 讀取所有傳感器 (如 nvme, amdgpu, k10temp, iwlifi 等)
- **GPU 監控** - 使用 ROCm-smi 監控 AMD GPU
- **Bcache 監控** - 緩存命中率、髒數據、讀寫統計
- **文件系統監控** - 監控目錄/文件變化
- **進程監控** - 查看運行的進程和服務
- **活動監控** - 鍵盤/鼠標輸入、截屏功能

### 技術棧

- **語言**: TypeScript (ESM)
- **運行時**: Node.js 22+
- **包管理器**: pnpm
- **關鍵依賴**:
  - `systeminformation` - 系統信息獲取
  - `chokidar` - 文件監控
  - `uiohook-napi` - 鍵盤/鼠標監控
  - `screenshot-desktop` - 截屏
  - `commander` - CLI 框架
  - `conf` - 配置管理
  - `vitest` - 測試框架

---

## 架構設計

本項目參考以下架構模式：

1. **功能模組化** - 每個監控功能作為獨立模組
2. **策略模式** - 每個監控器實現統一接口
3. **事件驅動** - 實時監控使用 EventEmitter
4. **依賴倒置** - CLI 依賴抽象接口，不直接依賴實現

### 參考架構

- **Clean Architecture** - 整潔架構（分層設計）
- **SOLID 原則** - 單一職責、開放封閉、里氏替換、接口隔離、依賴倒置
- **事件驅動架構 (EDA)** - 用於實時監控場景

### 目錄結構

```
system-monitor/
├── src/
│   ├── monitors/           # 監控模組 (策略實現層)
│   │   ├── system-resources.ts   # 系統資源 (CPU/內存/磁盤/網絡)
│   │   ├── temperature.ts        # 硬件溫度
│   │   ├── gpu.ts               # ROCm GPU 監控
│   │   ├── bcache.ts            # Bcache 緩存監控
│   │   ├── filesystem.ts        # 文件系統監控
│   │   ├── process.ts           # 進程/服務監控
│   │   ├── activity.ts          # 活動監控 (鍵盤/鼠標/截屏)
│   │   └── index.ts             # 導出入口
│   ├── utils/              # 工具函數 (通用層)
│   │   ├── formatters.ts          # 格式化函數
│   │   ├── config.ts              # 配置管理
│   │   └── index.ts               # 導出入口
│   ├── cli/               # CLI 入口 (應用層)
│   │   └── index.ts
│   ├── types/              # 類型聲明
│   │   └── screenshot-desktop.d.ts
│   └── index.ts            # 主入口
├── tests/                  # 測試文件
├── package.json
├── tsconfig.json
├── tsdown.config.ts
└── vitest.config.ts
```

### 分層設計

| 層次 | 說明 | 包含內容 |
|-----|------|----------|
| **應用層** | CLI 入口，協調各模組 | `cli/index.ts` |
| **領域層** | 監控邏輯，核心業務 | `monitors/*.ts` |
| **工具層** | 通用工具，格式化和配置 | `utils/*` |
| **類型層** | TypeScript 類型定義 | `types/*` |

### 模組設計原則

1. **單一職責**: 每個監控模組只負責一類監控功能
2. **異步優先**: 所有監控方法都是異步的，返回 Promise
3. **類型安全**: 使用 TypeScript 嚴格模式，定義完整的接口類型
4. **事件驅動**: 需要實時監控的模組 (filesystem, activity) 使用 EventEmitter
5. **優雅降級**: 外部工具不可用時返回空值或預設值，不拋出異常

### 接口定義模式

每個監控模組應遵循以下接口模式：

```typescript
// 監控數據接口
export interface XxxInfo {
  field1: number;
  field2: string;
}

// 監控器類
export class XxxMonitor {
  // 獲取單項數據
  async getXxx(): Promise<XxxInfo> { /* ... */ }
  
  // 獲取全部數據
  async getAll(): Promise<XxxInfo> { /* ... */ }
  
  // 檢查可用性 (可選)
  isAvailable(): boolean { /* ... */ }
}
```

### 類型定義模式

```typescript
// 監控數據接口
export interface XxxInfo {
  field1: number;
  field2: string;
  // ...
}

// 監控器類
export class XxxMonitor {
  async getXxx(): Promise<XxxInfo> { /* ... */ }
  async getAll(): Promise<XxxInfo> { /* ... */ }
}
```

---

## 功能列表與測試覆蓋

### 測試規範 (基於 AGENTS.md)

本項目測試規範基於：
- **Vitest 框架** - 測試運行器
- **V8 覆盖率** - 70% 阈值 (行/函数/语句)，65% (分支)
- **单元测试** - `*.test.ts` 命名

#### 測試命令

```bash
pnpm test              # 運行所有測試
pnpm test:watch       # 監聽模式
pnpm test:coverage    # 運行帶覆蓋率的測試
```

#### 測試文件位置

- 单元测试文件放在 `tests/` 目录
- 例如：`tests/monitor.test.ts`

#### 覆盖率要求

| 指标 | 阈值 |
|-----|------|
| 行覆盖率 | ≥ 70% |
| 函数覆盖率 | ≥ 70% |
| 语句覆盖率 | ≥ 70% |
| 分支覆盖率 | ≥ 65% |

> 注意：CLI、配置文件和类型声明文件不计入覆盖率

#### 提交前測試

- 修改逻辑后运行 `pnpm test` 再推送
- 确保新增功能有对应测试用例
- 运行 `pnpm test:coverage` 确保覆盖率达标

### 測試覆蓋矩陣

| 功能模組 | 方法 | 測試狀態 |
|---------|------|----------|
| **SystemResourcesMonitor** | `getCpuInfo()` | ✅ 已測試 |
| | `getMemoryInfo()` | ✅ 已測試 |
| | `getDiskInfo()` | ✅ 已測試 |
| | `getNetworkInfo()` | ✅ 已測試 |
| | `getOsInfo()` | ✅ 已測試 |
| | `getAll()` | ✅ 已測試 |
| | `formatUptime()` | ✅ 已測試 |
| **TemperatureMonitor** | `getCpuTemperature()` | ✅ 已測試 |
| | `getAll()` | ✅ 已測試 |
| | `getGpuTemperature()` | ✅ 已測試 |
| | `getDiskTemperature()` | ✅ 已測試 |
| | `getBatteryTemperature()` | ✅ 已測試 |
| | `formatTemperature()` | ✅ 已測試 |
| | `getAllHwmonSensors()` | ✅ 已測試 |
| **GpuMonitor** | `getGpuInfo()` | ✅ 已測試 |
| | `isRocmAvailable()` | ✅ 已測試 |
| | `getRocmDevices()` | ✅ 已測試 |
| | 自定義路徑 | ✅ 已測試 |
| **BcacheMonitor** | `getAll()` | ✅ 已測試 |
| | `getBcacheUuids()` | ✅ 已測試 |
| | `getCacheHitRate()` | ✅ 已測試 |
| | `getRecentStats()` | ✅ 已測試 |
| | `isAvailable()` | ✅ 已測試 |
| **ProcessMonitor** | `getProcessList()` | ✅ 已測試 |
| | `getProcessStats()` | ✅ 已測試 |
| | `findProcess()` | ✅ 已測試 |
| | `getServices()` | ✅ 已測試 |
| | `getService()` | ✅ 已測試 |
| **FileSystemMonitor** | 構造函數 | ✅ 已測試 |
| | `isWatching()` | ✅ 已測試 |
| | `getWatchedPaths()` | ✅ 已測試 |
| | `getEvents()` | ✅ 已測試 |
| | `getEventsByType()` | ✅ 已測試 |
| | `getRecentChanges()` | ✅ 已測試 |
| | `clearEvents()` | ✅ 已測試 |
| | `close()` | ✅ 已測試 |
| **ActivityMonitor** | 構造函數 | ✅ 已測試 |
| | `getKeyCount()` | ✅ 已測試 |
| | `getMouseClickCount()` | ✅ 已測試 |
| | `getMouseMoveCount()` | ✅ 已測試 |
| | `getLastActivityTime()` | ✅ 已測試 |
| | `getIdleTime()` | ✅ 已測試 |
| | `resetCounts()` | ✅ 已測試 |
| | `stop()` | ✅ 已測試 |
| **Utils** | `formatBytes()` | ✅ 已測試 |
| | `formatPercentage()` | ✅ 已測試 |
| | `formatTemperature()` | ✅ 已測試 |
| | `formatUptime()` | ✅ 已測試 |
| | `formatTimestamp()` | ✅ 已測試 |
| | `formatSpeed()` | ✅ 已測試 |
| | `truncate()` | ✅ 已測試 |
| | `colorize()` | ✅ 已測試 |
| | `colorizeTemperature()` | ✅ 已測試 |

### 運行測試

```bash
cd system-monitor
pnpm test              # 運行所有測試
pnpm test:watch       # 監聽模式
pnpm test:coverage    # 運行帶覆蓋率的測試
```

---

## 使用指南

### CLI 命令

> **注意**: 請使用 `pnpm exec tsx src/cli/index.ts <command>` 或 `node dist/cli/index.js <command>` 運行命令，避免選項解析問題。

```bash
# 進入項目目錄
cd system-monitor

# 正確的運行方式
pnpm exec tsx src/cli/index.ts status
pnpm exec tsx src/cli/index.ts bcache -p hour

# 構建後運行
pnpm build
node dist/cli/index.js status
```

#### 可用命令

| 命令 | 描述 | 範例 |
|-----|------|------|
| `status` | 顯示系統資源狀態 | `pnpm exec tsx src/cli/index.ts status` |
| `status --json` | JSON 格式輸出 | `pnpm exec tsx src/cli/index.ts status --json` |
| `status -r <path>` | 指定 rocm-smi 路徑 | `pnpm exec tsx src/cli/index.ts status -r /custom/rocm-smi` |
| `dashboard` | 顯示所有系統信息的儀表板 | `pnpm exec tsx src/cli/index.ts dashboard` |
| `dashboard --json` | JSON 格式輸出 | `pnpm exec tsx src/cli/index.ts dashboard --json` |
| `temp` | 顯示硬件溫度 (含所有 hwmon 傳感器) | `pnpm exec tsx src/cli/index.ts temp` |
| `temp -r <path>` | 指定 rocm-smi 路徑 | `pnpm exec tsx src/cli/index.ts temp -r /custom/rocm-smi` |
| `gpu` | 顯示 ROCm GPU 信息 | `pnpm exec tsx src/cli/index.ts gpu` |
| `gpu --rocm-path <path>` | 指定 rocm-smi 路徑 | `pnpm exec tsx src/cli/index.ts gpu --rocm-path /custom/path/rocm-smi` |
| `gpu --json` | JSON 格式輸出 | `pnpm exec tsx src/cli/index.ts gpu --json` |
| `bcache` | 顯示 Bcache 統計 | `pnpm exec tsx src/cli/index.ts bcache` |
| `bcache -p <period>` | 統計周期 (5min/hour/day/total) | `pnpm exec tsx src/cli/index.ts bcache -p hour` |
| `bcache --json` | JSON 格式輸出 | `pnpm exec tsx src/cli/index.ts bcache --json` |
| `processes` | 顯示進程列表 | `pnpm exec tsx src/cli/index.ts processes` |
| `processes -l 20` | 顯示前 20 個進程 | `pnpm exec tsx src/cli/index.ts processes -l 20` |
| `watch` | 持續監控資源 | `pnpm exec tsx src/cli/index.ts watch` |
| `watch -i 2000` | 每 2 秒更新 | `pnpm exec tsx src/cli/index.ts watch -i 2000` |
| `screenshot` | 截取螢幕截圖 | `pnpm exec tsx src/cli/index.ts screenshot` |
| `screenshot -o /path/img.png` | 指定輸出路徑 | `pnpm exec tsx src/cli/index.ts screenshot -o ~/screenshot.png` |
| `watch-files` | 監控文件變化 | `pnpm exec tsx src/cli/index.ts watch-files -p "/tmp,/home"` |

### 程序化使用

```typescript
import { 
  SystemResourcesMonitor,
  TemperatureMonitor,
  GpuMonitor,
  BcacheMonitor,
  ProcessMonitor,
  FileSystemMonitor,
  ActivityMonitor
} from './src/monitors/index.js';

// 系統資源
const sysMonitor = new SystemResourcesMonitor();
const resources = await sysMonitor.getAll();
console.log(resources.cpu.usage); // CPU 使用率
console.log(resources.memory.usedPercent); // 內存使用率

// 溫度
const tempMonitor = new TemperatureMonitor();
const temp = await tempMonitor.getAll();
console.log(temp.cpu); // CPU 溫度

// 溫度 (所有 hwmon 傳感器)
const hwmonSensors = await tempMonitor.getAllHwmonSensors();
console.log(hwmonSensors);
// 輸出: [{ device: 'nvme', name: 'Composite', temperature: 30 }, ...]

// GPU (ROCm)
const gpuMonitor = new GpuMonitor('/opt/rocm/bin/rocm-smi');
const gpus = await gpuMonitor.getGpuInfo();
console.log(gpus[0]?.temperature);

// Bcache
const bcacheMonitor = new BcacheMonitor();
const bcaches = await bcacheMonitor.getAll();
console.log(bcaches[0]?.stats.fiveMinute.cacheHits);
console.log(bcaches[0]?.stats.fiveMinute.cacheMisses);
console.log(bcaches[0]?.stats.fiveMinute.cacheHitRatio);

// 進程
const procMonitor = new ProcessMonitor();
const processes = await procMonitor.getProcessList(10);

// 文件監控
const fsMonitor = new FileSystemMonitor();
fsMonitor.watch({ paths: ['/tmp'] });
fsMonitor.on('change', (event) => {
  console.log(event.type, event.path);
});

// 截屏
const activityMonitor = new ActivityMonitor();
const filepath = await activityMonitor.takeScreenshot();
```

---

## 調試指南

### 常見錯誤與解決

#### 1. TypeScript 編譯錯誤

```bash
# 運行類型檢查
pnpm tsgo
```

常見問題：
- **TS6133**: 未使用的變量/導入 - 刪除或使用 `// eslint-disable` 註釋
- **TS2339**: 屬性不存在 - 檢查類型定義，使用可選鏈或類型斷言
- **TS2694**: 命名空間缺少成員 - 檢查 `systeminformation` 包的導出類型

#### 2. 運行時錯誤

##### ROCm/GPU 相關

```bash
# 檢查 rocm-smi 是否存在
ls -la /opt/rocm/bin/rocm-smi

# 手動測試 rocm-smi
/opt/rocm/bin/rocm-smi --showproductname
```

錯誤：`ROCm not available`
- 解決：確保安裝了 ROCm，或使用 `--rocm-path` 指定正確路徑

##### Bcache 相關

```bash
# 檢查 bcache 是否可用
ls -la /sys/fs/bcache/

# 列出所有 bcache UUID
ls /sys/fs/bcache/

# 查看詳細統計
cat /sys/fs/bcache/<uuid>/stats_five_minute/cache_hits
cat /sys/fs/bcache/<uuid>/stats_five_minute/cache_misses
```

錯誤：`No bcache devices found`
- 解決：系統未使用 bcache，或權限不足

##### 文件監控權限

```bash
# 檢查目錄權限
ls -la /path/to/watch
```

##### 截屏失敗

- Windows: 需要安裝依賴
- Linux: 可能需要相關圖形庫

#### 3. 調試技巧

##### 啟用詳細日誌

在代碼中添加調試輸出：
```typescript
console.log('[DEBUG] Function called with:', params);
```

##### 檢查外部依賴

```typescript
// 在 GpuMonitor 中
constructor() {
  this.useRocm = existsSync(this.rocmSmiPath);
  console.log('[DEBUG] ROCm available:', this.useRocm);
}
```

##### 使用 JSON 輸出調試

```bash
pnpm dev -- status --json
pnpm dev -- gpu --json
pnpm dev -- temp --json
```

---

## 新增功能指南

### 步驟 1: 創建監控模組

在 `src/monitors/` 下創建新文件：

```typescript
// src/monitors/new-feature.ts
import { EventEmitter } from 'events';

export interface NewFeatureInfo {
  field1: number;
  field2: string;
}

export class NewFeatureMonitor extends EventEmitter {
  async getInfo(): Promise<NewFeatureInfo> {
    // 實現邏輯
    return { field1: 1, field2: 'test' };
  }

  async getAll(): Promise<NewFeatureInfo> {
    return this.getInfo();
  }
}
```

### 步驟 2: 導出模組

在 `src/monitors/index.ts` 中添加導出：

```typescript
export { NewFeatureMonitor } from './new-feature.js';
export type { NewFeatureInfo } from './new-feature.js';
```

### 步驟 3: 添加 CLI 命令

在 `src/cli/index.ts` 中添加：

```typescript
program
  .command('new-feature')
  .description('Description')
  .option('-j, --json', 'Output as JSON')
  .action(async (options) => {
    const monitor = new NewFeatureMonitor();
    const info = await monitor.getAll();
    
    if (options.json) {
      console.log(JSON.stringify(info, null, 2));
      return;
    }
    
    console.log('Field1:', info.field1);
    console.log('Field2:', info.field2);
  });
```

### 步驟 4: 添加測試

在 `tests/monitor.test.ts` 中添加：

```typescript
describe('NewFeatureMonitor', () => {
  it('should get info', async () => {
    const monitor = new NewFeatureMonitor();
    const info = await monitor.getInfo();
    expect(info).toHaveProperty('field1');
  });
});
```

### 步驟 5: 驗證

```bash
pnpm tsgo          # 類型檢查
pnpm test          # 運行測試
pnpm dev -- new-feature  # 測試 CLI
```

---

## 代碼規範

本項目遵循以下規範，請在提交前運行檢查：

```bash
pnpm tsgo      # TypeScript 類型檢查
pnpm test      # 運行測試
```

### 規範依據

本項目代碼規範基於：
- **TypeScript 官方標準** - 嚴格類型檢查
- **ESLint + Oxlint** - 代碼質量規則 (參考 `oxlintrc` 配置)
- **項目 AGENTS.md** - OpenClaw 項目規範

### 核心規則 (來自 AGENTS.md)

1. **優先使用嚴格類型** - 避免使用 `any`
2. **禁止 `@ts-nocheck`** - 應修復根本原因
3. **禁止原型鏈修改** - 使用顯式繼承/組合
4. **使用 ESM 導入** - `import { x } from './module'`
5. **文件大小** - 保持在 ~500-700 行以內
6. **為複雜邏輯添加註釋**

### 命名規則

#### 文件命名
- 使用 kebab-case: `system-resources.ts`, `gpu-monitor.ts`
- 測試文件: `*.test.ts`

#### 類名
- 使用 PascalCase: `SystemResourcesMonitor`, `TemperatureMonitor`

#### 接口/類型
- 使用 PascalCase: `CpuInfo`, `GpuInfo`
- 接口名稱以 `Info` 結尾: `XxxInfo`
- 統計類型以 `Stats` 結尾: `ProcessStats`

#### 方法命名
- 使用 camelCase
- 獲取單項: `getCpuInfo()`, `getMemoryInfo()`
- 獲取全部: `getAll()`
- 獲取多項: `getGpuInfo()` (返回數組)
- 檢查可用性: `isRocmAvailable()`, `isWatching()`

### 函數調用規則

1. **優先並發調用**: 使用 `Promise.all()` 並發獲取獨立的監控數據
   ```typescript
   // Good
   const [cpu, memory, disk] = await Promise.all([
     this.getCpuInfo(),
     this.getMemoryInfo(),
     this.getDiskInfo()
   ]);
   
   // Bad - 順序調用
   const cpu = await this.getCpuInfo();
   const memory = await this.getMemoryInfo();
   ```

2. **錯誤處理**: 監控方法不應拋出異常，返回空值或預設值
   ```typescript
   // Good
   async getGpuInfo(): Promise<GpuInfo[]> {
     try {
       // 實現
     } catch {
       return []; // 返回空數組
     }
   }
   
   // Bad
   async getGpuInfo(): Promise<GpuInfo[]> {
     return await getData(); // 可能拋出異常
   }
   ```

3. **可選鏈和空值合併**: 使用 `?.` 和 `??` 處理可能不存在的屬性
   ```typescript
   const temp = data?.temperature ?? null;
   const name = gpu?.name ?? 'Unknown';
   ```

4. **格式化函數**: 將格式化邏輯放在 `utils/formatters.ts` 中
   ```typescript
   // Good
   console.log(`Temperature: ${formatTemperature(cpu.temp)}`);
   
   // Bad
   console.log(`Temperature: ${cpu.temp?.toFixed(1) ?? 'N/A'}°C`);
   ```

### 類型規範

1. **避免使用 `any`**: 使用具體類型或 `unknown`
2. **導出所有類型**: 在 `index.ts` 中導出接口類型供外部使用
3. **使用類型斷言時提供完整上下文**:
   ```typescript
   // Good
   const value = (data as { temp?: number }).temp ?? null;
   ```
   避免:
   ```typescript
   // Bad
   const value = data.temp; // 可能為 undefined
   ```

### 提交前檢查清單

- [ ] `pnpm tsgo` 通過 (無 TypeScript 錯誤)
- [ ] `pnpm test` 通過 (所有測試通過)
- [ ] 新功能有對應測試用例
- [ ] 複雜邏輯有註釋說明
   
   // 避免
   const value = data.temp; // 可能為 undefined
   ```

### 註釋規範

- 為複雜邏輯添加簡短註釋
- 公共 API 添加 JSDoc 註釋
- 不需要為每行代碼添加註釋

### 提交規範

使用預設的提交腳本：

```bash
pnpm exec scripts/committer "<message>" <files...>
```

消息格式：`功能模組: 描述`

範例：
```bash
pnpm exec scripts/committer "gpu: add ROCm monitoring support" src/monitors/gpu.ts src/cli/index.ts
```

---

## 附錄

### 依賴版本

```json
{
  "systeminformation": "^5.22.0",
  "chokidar": "^3.6.0",
  "screenshot-desktop": "^1.15.0",
  "uiohook-napi": "^1.5.4",
  "commander": "^11.1.0",
  "conf": "^12.0.0",
  "vitest": "^1.2.0",
  "typescript": "^5.3.3"
}
```

### 運行時要求

- Node.js 22+ (或 Bun)
- pnpm 10+
- 對於 GPU 監控: ROCm 5.6+
- 對於 Bcache 監控: 系統需使用 bcache (通過 `/sys/fs/bcache` 訪問)

### 相關資源

#### 核心庫文檔
- [systeminformation 文檔](https://systeminformation.io/) - 系統信息獲取
- [ROCm 文档](https://rocm.docs.amd.com/) - AMD GPU 監控
- [chokidar 文檔](https://github.com/paulmillr/chokidar) - 文件監控
- [commander 文檔](https://github.com/tj/commander.js) - CLI 框架
- [conf 文檔](https://github.com/sindresorhus/conf) - 配置管理
- [vitest 文檔](https://vitest.dev/) - 測試框架

#### Bcache 相關
- [Linux Bcache 文檔 (Kernel.org)](https://www.kernel.org/doc/Documentation/admin-guide/bcache.rst) - 官方內核文檔
- [Bcache Wiki](https://bcache.evilpiepirate.org/) - Bcache 官方 Wiki
- [Bcache GitHub](https://github.com/g2p/bcache-tools) - Bcache 工具
- [Linux Block Layer bcache](https://www.kernel.org/doc/Documentation/block/bcache.txt) - 內核塊設備文檔
- [Sysfs bcache 結構](https://www.kernel.org/doc/Documentation/ABI/stable/sysfs-block-bcache) - Sysfs 接口文檔

#### GPU 監控
- [ROCm SMI 文檔](https://rocm.docs.amd.com/en/latest/reference/rocm-smi.html) - rocm-smi 命令詳解
- [ROCm System Management Interface](https://github.com/ROCm/rocprofiler-compute) - ROCm 工具

#### 系統監控
- [Linux sysfs 文檔](https://www.kernel.org/doc/Documentation/) - 內核 Sysfs 接口
- [Linux /proc 文件系統](https://www.kernel.org/doc/Documentation/filesystems/proc.txt) - Procfs 接口
- [lm-sensors 文檔](https://hwmon.wiki.kernel.org/) - 硬件監控
