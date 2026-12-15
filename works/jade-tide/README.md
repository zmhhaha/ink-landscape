# 碧海潮生

[![碧海潮生](preview.png)](jade-tide.png)

[原画 PNG](jade-tide.png) · [固定笔迹](layers.json.gz) · [绘画源码](tide.mjs) · [作品集](../README.md)

2026-12-15。收录第三稿：近岸岩台向海中逐渐降低，潮水从断缝间穿过，湿石顶面映着朝光。逻辑画幅 1800 × 1080，原画 3600 × 2160，预览 1440 × 864。库修订为 `4204ed4b5d0801168eb6d4a3ba08124f7c6edc8b`。

## 保存内容

- [tide.mjs](tide.mjs) 组织潮水、帆船、天光和层序，各层种子写在 `layer()` 调用中。[海岛](isles.mjs)、[礁石](reef.mjs)和[题印](title.mjs)各自保存笔路与局部种子。
- `layers.json.gz` 解压后是按绘制顺序排列的 `[名称, InkScene]` 数组，共 16 层、19,567 笔普通笔触和 4,913 次铺染。笔迹 ID 在各层内独立。
- 原画使用 Node.js 24.21.0 和 `@napi-rs/canvas` 1.2.1 导出，预览由原画缩小。Canvas 2D 采用 `classic` 配置，绝对时间 8 秒，仅首层清屏，`paperTexture` 为 0.025。合成后调用 `paperTooth()` 添加纸纹与墨边扰动，种子 1045，后处理不在笔迹数据内。

## 回放与比较

安装项目依赖后，在仓库根目录运行：

```sh
npm run build
node works/jade-tide/studio.mjs
```

[本地服务](studio.mjs) 打印只读地址，按 Ctrl+C 停止。[回放页](studio.html) 默认读取固定笔迹；加 `?source` 从源码重绘。用 `?plain` 或 `?source&plain` 关闭内置纸纹和后处理。比较库版本时请固定浏览器、画幅和纸纹设置，不同 Canvas 后端不保证逐像素一致。

## SHA-256

| 文件 | 校验值 |
| --- | --- |
| `jade-tide.png` | `ef5017e42e73a3a16f64ca45b06e417e5dfc44418b9e22a8e9aeb68e269add8a` |
| `preview.png` | `4d22564f847c529ce09ada581ef51db9a832b92e19fe4c25435228691bc039bb` |
| `layers.json.gz` | `39c626c60411b7a97b43ba16f138d2f545c95cd3f0591e0cb96ddd7858a8f747` |
| 解压后的 `layers.json` | `d65e468831e73b60b1d40810f136b88759d6319859f82e1b792068ce74994e55` |
