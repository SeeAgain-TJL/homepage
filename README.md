# Tingjieli · Personal Space

山景个人主页与站点入口。React、TypeScript 和 Vite；生产环境只提供静态文件，不需要数据库或 Node 常驻服务。

```sh
npm ci
npm run dev
npm run lint
npm run build
```

站点入口在 `src/data/sites.ts` 中配置；未上线的入口仅打开本站的说明页。当前山景素材与字体出处见 `public/images/hero/CREDITS.md`。

## 发布

GitHub 保存源码；发行包 `homepage-<版本>.tar.gz` 包含可直接托管的 `index.html`、JS、CSS、字体、图片和视频。无需在 ECS 上安装依赖。请将压缩包保存在 `/root/homepage/`，校验同名 `.sha256` 文件后再解压到一个新的版本目录。该目录用于保存发行包，不需要给 Nginx 开放 `/root` 的访问权限。

正式切换时，将解包后的文件发布到 **www.tingjieli.shop 专属**的静态站点目录；不要覆盖其他子域的目录、修改共享默认站点或放宽 `/root` 的权限。

## 本地动效验收

云层和地形分开渲染；4K 指山景底片，不是全屏 4K 视频。素材生成方法见 `public/images/hero/CREDITS.md`。`src/lib/useViewfinder.ts` 只处理取景平移，文字、签名的反馈由 CSS 驱动；不需要每帧更新 React。

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 5186
# 另一个终端；需安装 Chrome、playwright-core（或用 PW_CORE 指定其路径）
node scripts/check-motion.cjs http://127.0.0.1:5186
node scripts/check-cloud-loop.mjs /path/to/ffmpeg
# Chrome + WebKit: pause a photo at 50% and test interrupted responses against dist/
node scripts/check-loading.cjs
# 移动布局回归；额外安装 Playwright WebKit，或将最后一个参数改为 chromium
node scripts/check-mobile.cjs http://127.0.0.1:5186 chromium,webkit
```

浏览器检查包括：普通/高 DPI 桌面、竖屏触控、限速冷启动、减少动效和省流、遮罩加载失败、键盘操作。报告、截图和指针操作录屏写入本地 `docs/motion-study/`，不进入静态站点。无录屏的采样窗口单独计算交互帧间隔和视频掉帧；完整访问的计数另存，不将冷解码或录屏开销算成稳定播放的表现。
