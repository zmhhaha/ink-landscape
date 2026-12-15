# 临徐悲鸿《奔马》

[![临徐悲鸿《奔马》](preview.png)](gallop.png)

[临摹稿 PNG](gallop.png) · [固定笔迹](layers.json.gz) · [绘画源码](gallop.mjs) · [作品集](../README.md)

2026-12-15。以徐悲鸿《奔马》为范本的程序化水墨临摹。重墨沿颈前缘落下，与肩胛的斜笔之间留出纸白。近蹄只在趾端和后缘着墨，鬃尾由浓墨根部向外散锋。这里收录的是临摹稿，不包含原作图像，重绘也不需要底图。

逻辑画幅 1600 × 1200，高清图 3200 × 2400，预览 1280 × 960。库修订为 `4204ed4b5d0801168eb6d4a3ba08124f7c6edc8b`。

## 笔迹与层序

[gallop.mjs](gallop.mjs) 按以下顺序组画，每层种子为 `10485 + 13 * i`，从第 0 层开始。各局部的笔路与随机种子保存在对应模块里。

1. [地面扬尘](ground.mjs)、[远侧两腿](legs.mjs)和[尾](tail.mjs)。
2. [颈胸](neck.mjs)、[后胯](haunch.mjs)和[肩腹](barrel.mjs)，共用[侧锋和铺染笔法](brush.mjs)。
3. [近侧两腿](legs.mjs)、[头部](head.mjs)、[鬃毛](mane.mjs)和[局部提按与飞白](accents.mjs)。

`layers.json.gz` 解压后是按绘制顺序排列的 `[名称, InkScene]` 数组，共 10 层、5,067 笔普通笔触和 2,949 次铺染。笔迹 ID 在各层内独立。

## 回放与比较

安装项目依赖后，在仓库根目录运行：

```sh
npm run build
node works/xu-gallop/studio.mjs
```

打开[本地服务](studio.mjs)打印的地址，按 Ctrl+C 停止服务。[回放页](studio.html)默认读取固定笔迹；加 `?source` 从源码重绘。用 `?plain` 或 `?source&plain` 关闭内置纸纹和后处理。

高清图使用 Node.js 24.21.0 和 `@napi-rs/canvas` 1.2.1 导出，预览由高清图缩小。Canvas 2D 使用 `classic` 配置，绝对时间 8 秒，仅首层清屏，`paperTexture` 为 0.025。合成后调用 [sizePaper()](paper.mjs) 处理纸纹与墨色，种子为 379712；该步骤不在笔迹数据内。不同 Canvas 后端的像素可能有差异，比较时应固定后端、画幅和纸纹设置。

## SHA-256

| 文件 | 校验值 |
| --- | --- |
| `gallop.png` | `a9c62ff1efea6305a60a7eec5c0834f20c42443f55b944cbfabc93ccb6de29d4` |
| `preview.png` | `b5b6a25b7d715fb0ff4f9023eb2197b97e2ea8277f373be36fcb5b1260b6fae6` |
| `layers.json.gz` | `87b798ea104ebf85ea9b4b2700056cfac09a6008f6c2b1499e31e783c99f1fb8` |
| 解压后的 `layers.json` | `e57d1f9721941a209a2ce7fcb3bcd7cfe0122bf04128661cdae1cdc804b73d31` |
