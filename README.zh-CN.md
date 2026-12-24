# 自选投研面板（Watchlist Dashboard）

[English](./README.md) | **简体中文**

整合 **自选总览（宏观情绪 + 美联储利率与周期独立看板 + 四市场日成交额 + 12 项指标速查）**、**Circle (`CRCL`)**、**Google (`GOOGL`)**、**腾讯控股 (`0700.HK`)** 与 **我的持仓（多币种资产与仓位体检）** 的统一移动端优先 PWA 投研面板。

- **统一视觉 + 深/浅双主题**：自动跟随系统外观，支持顶部一键切换「深色 / 浅色」；统一采用红涨绿跌与等宽数字排版；
- **模块级访问保护**：仅「我的」持仓模块与 `/api/portfolio` 需要密码鉴权（未配置 `APP_ACCESS_PASSWORD` 时默认锁定，本地部署同样不可访问），其余看板与接口全部公开访问；
- **自动刷新 + SWR 秒开缓存**：支持顶部自定义刷新间隔（带倒计时，后台标签页自动暂停）与本地 SWR 缓存，二次打开零白屏；
- **iPhone 原生级 PWA**：底部磨砂玻璃 Tab Bar（适配安全区），支持 Safari「添加到主屏幕」全屏运行；
- **零运维云端托管**：基于 Vercel Serverless Functions + Vercel Blob + Vercel Schedules 构建，自动按日归档历史数据，无需自建数据库与常驻服务器。

---

## 核心功能模块

### 1. 自选总览首页
- **市场情绪与 8 格宏观风向条**：
  - 实时同步 CNN 美股恐慌贪婪指数与 Alternative.me 加密恐慌贪婪指数；
  - 8 格宏观与周期锚点：`10Y 美债`、`VIX 波动率`、`美元 DXY`、`BTC`、`标普 500`、`纳指 100`、`高收益债 HYG`、`3M 短债`。
- **美联储利率与货币政策周期（独立板块）**：
  - 实时对接纽约联储（NY Fed）官方 FOMC 联邦基金目标利率区间、有效联邦基金利率（`EFFR`）与隔夜担保融资利率（`SOFR`）；
  - 自动推演并定性当前所处 **加息周期 / 降息周期**（含累计调整基点、连续动作次数、最近一次决议生效日、距周期峰值/前低水位差）；
  - 结合 30 天联邦基金利率期货（`ZQ=F`）隐含利率与 `2Y` 美债收益率给出市场远期鹰鸽计价，并内置 2022 至今 FOMC 历次决议阶梯走势图与三标的（`CRCL` / `GOOG` / `0700.HK`）传导提示。
- **自选标的快览**：一屏展示 `CRCL`、`GOOG`、`0700.HK` 实时价格、涨跌幅与核心指标，点击进入对应深度投研看板。
- **市场成交额（A股 / 港股 / 美股 / 加密）**：
  - **A股 (`CN`)**：沪深京三市股票成交额合计（东方财富日频口径，备源腾讯行情，单位 `万亿人民币`），立得近 260 个交易日历史；
  - **港股 (`HK`)**：港交所主板全市场成交额（东方财富大市日 K，备源腾讯行情，单位 `亿港元`），立得近 260 个交易日历史；
  - **美股 (`US`)**：全美现金证券市场各交易所及 FINRA TRF 汇总（Cboe 官方历史日 CSV，单位 `亿美元`），立得近 260 个交易日历史；
  - **加密 (`CR`)**：全球加密货币市场 24H 总成交额（CoinPaprika 主源，依次降级备源 CoinLore / Alternative.me / CoinGecko，单位 `亿美元`），每日自动归档至云端沉淀历史序列；
  - **精细化历史明细弹窗**：点击任意卡片「历史明细」弹出宽弹窗，支持 **4 市场快捷切换**、**多周期筛选**（`近 7 日` / `近 30 日` / `近 90 日` / `近 1 年` / `全部`）、**区间 4 维统计 KPI**（均值/峰值/谷值/水位分位与放缩量判定）、**Recharts 交互柱状图 + 均值参考线**，以及可按「日期最新 / 成交额降序」切换的逐日明细表；
  - **后台无人值守自动归档**：通过 Vercel Schedules（`turnover-daily-sync`）在每日北京时间 **`08:30` / `16:30` / `23:30`** 自动调用私有函数 `api/turnover-sync` 拉取最新数据并写入云端持久化存储（最多保留 400 天）。
- **指标速查（12 项 4×3 看板）**：
  - 自动高亮当前所处区间并给出操作参考，覆盖：美股恐慌贪婪、加密恐慌贪婪、10Y 美债收益率、VIX 波动率、美元指数 DXY、BTC 日涨跌、标普 500 偏离 MA200、纳指 100 52W 回撤、高收益债 HYG 偏离 MA200、10Y-3M 美债利差、**恒生指数偏离 MA200**、**3M 短债收益率**。

### 2. 个股深度看板
- **Circle (`CRCL`)**：实时行情、USDC 流通量与储备利息收益敏感性模型、核心业务指标追踪；
- **Google (`GOOGL`)**：财务拆解、AI CapEx 与估值模型、关键财报窗口倒计时与核心叙事/风险催化追踪看板（状态与研判笔记自动本地保存）；
- **腾讯控股 (`0700.HK`)**：港股实时行情、汇率与恒科联动、核心基本面与估值分析。

### 3. 我的持仓（Portfolio）
- 支持维护多币种现金（`USD` / `CNY` / `HKD`）与股票持仓，云端持久化同步，跨设备（Mac / iPhone）实时一致；
- 自动换算展示币种、统计盈亏与持仓结构，并结合市场情绪生成仓位体检参考。

---

## 后端 API 与存储架构

- **公开业务接口（6 个，免密码访问）**：
  - `/api/sentiment`：美股/加密情绪 + 9 项宏观周期指标（含 `^HSI`、`^IRX` 等）
  - `/api/fed`：美联储 FOMC 目标利率区间、`EFFR`/`SOFR`、加降息周期自动判定、2022 至今历次决议序列与市场远期利率预期
  - `/api/turnover`：A股 / 港股 / 美股 / 加密四市场日成交额与历史序列聚合（含 5 分钟内存缓存）
  - `/api/circle`、`/api/google`、`/api/tencent`：各标的深度看板实时数据接口
- **受保护持仓接口（2 个，需密码且默认关闭）**：
  - `/api/auth`：登录验证、配置状态检查与锁屏退出
  - `/api/portfolio`：个人现金与持仓读写 + 实时行情估值（未配置 `APP_ACCESS_PASSWORD` 时默认禁用）
- **私有后台定时函数（1 个）**：
  - `api/turnover-sync`：由 `vercel.json` 的 `schedules`（`schedule/v1beta` 私有触发器）驱动，无公开 HTTP 入口，每日三次自动归档成交额历史。
- **三层自动降级持久化驱动**（持仓与成交额历史共用）：
  1. **Upstash Redis / Vercel KV**（配置 `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` 或 `KV_REST_API_*` 时优先启用）
  2. **Vercel Blob 私有存储**（配置 `BLOB_READ_WRITE_TOKEN` 时启用，默认推荐）
  3. **本地 JSON 文件回退**（仅本地开发无云端配置时回退至 `.local-*.json`，已被 `.gitignore` 忽略）

---

## 环境变量配置

在本地 `.env.local` 或 Vercel 项目 Settings → Environment Variables 中配置：

| 变量名 | 必需 | 说明 |
| :--- | :---: | :--- |
| `APP_ACCESS_PASSWORD` | 推荐 | 面板访问密码（用于登录与锁屏保护） |
| `APP_AUTH_SECRET` | 推荐 | 会话签名密钥（建议 32 位以上随机字符串） |
| `BLOB_READ_WRITE_TOKEN` | 推荐 | Vercel Blob 私有存储 Token，用于持仓与成交额历史云端归档 |
| `UPSTASH_REDIS_REST_URL` | 可选 | 若改用 Upstash Redis 持久化，填写 REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | 可选 | 若改用 Upstash Redis 持久化，填写 REST Token |

---

## 本地开发

```bash
npm install
npm run dev
```

默认监听 `http://localhost:5180`（内置全部 `/api/*` 开发中间件）。

常用脚本：

```bash
npm run dev        # 启动本地开发服务（Vite + API 中间件）
npm run typecheck  # 运行 TypeScript 严格类型检查
npm run build      # 类型检查并构建生产产物（dist/）
npm run preview    # 本地预览生产构建（端口 4180）
```

---

## 部署到 Vercel 与定时任务管理

### 命令行一键部署

```bash
npx vercel login
npx vercel deploy --prod --yes
```

部署完成后，终端会输出生产访问地址，并自动激活 `vercel.json` 中声明的 `turnover-daily-sync` 定时任务。

### 常用 Vercel Schedules 运维命令

```bash
# 查看生产环境定时任务状态（确认 turnover-daily-sync 为 Active）
npx vercel schedules list

# 查看近 7 天自动归档执行记录
npx vercel schedules executions list turnover-daily-sync --since 7d

# 手动立即触发一次生产环境归档
npx vercel schedules invoke turnover-daily-sync
```

> **提示**：也可在 Vercel Dashboard 导入本 GitHub 仓库（Framework 选择 `Vite`），实现 `git push` 自动触发生产部署。

---

## iPhone 添加到主屏幕（类原生 App 体验）

1. 用 iPhone 自带 **Safari** 打开已部署的 Vercel 网址；
2. 点击底部中间的 **分享按钮**（方框带向上箭头）；
3. 向下滑动点击 **「添加到主屏幕」** → 点右上角 **「添加」**；
4. 之后直接从桌面图标启动，全屏无地址栏，支持安全区适配与系统深浅色切换。
