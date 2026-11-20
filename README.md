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
