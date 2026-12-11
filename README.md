# 自选投研终端（Watchlist Dashboard）

整合 **Circle (`CRCL`)**、**Google (`GOOGL`)**、**腾讯控股 (`0700.HK`)** 与 **Nasdaq-100 (`NDX`)** 四大看板的统一移动端优先 PWA 应用：

- **统一视觉风格 + 深/浅双主题**：默认自动跟随 iPhone 系统深浅色外观，右上角支持「自动 / 深色 / 浅色」一键切换；
- **4 标的自选总览首页**：一屏查看 4 个标的实时行情、涨跌幅与核心估值指标，点击卡片直接进入深度看板；
- **iPhone 原生级导航**：底部磨砂玻璃 Tab Bar（适配安全区），支持 Safari「添加到主屏幕」全屏打开；
- **零成本部署**：后端已统一整合为 4 个 Vercel Serverless Functions（`/api/circle`、`/api/google`、`/api/tencent`、`/api/ndx`），无需数据库、无需买域名、无需常开 Mac。

---

## 本地运行

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:5180` 即可体验（包含全部 4 个实时行情 API）。

---

## 零成本部署到 Vercel（无需域名，永不休眠）

### 方式一：命令行一键部署（最快，1 分钟）

```bash
cd /Users/iwanlebron/dashboard/watchlist-dashboard
npx vercel login
npx vercel --prod
```

按回车确认默认项，完成后终端会输出一个免费的永久 HTTPS 网址（如 `https://watchlist-dashboard-xxx.vercel.app`）。

### 方式二：GitHub 导入自动部署（推荐长期维护）

1. 在 GitHub 新建一个仓库（Private 也可以），把 `watchlist-dashboard/` 推送上去；
2. 登录 [vercel.com](https://vercel.com)（支持直接用 GitHub 账号免费注册）；
3. 点击 **Add New → Project**，导入该仓库，保持默认配置（Framework: `Vite`），点击 **Deploy**；
4. 部署完成后自动获得免费 `https://xxx.vercel.app` 域名，后续 `git push` 自动更新。

---

## iPhone 添加到主屏幕（类原生 App 体验）

1. 用 iPhone 自带 **Safari** 打开你的 Vercel 网址；
2. 点击底部中间的 **分享按钮**（方框带向上箭头）；
3. 向下滑动点击 **「添加到主屏幕」** → 点右上角 **「添加」**；
4. 以后直接从 iPhone 桌面图标打开，全屏无地址栏，且自动跟随 iOS 深浅色模式。
