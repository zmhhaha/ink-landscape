# 临朱耷《枯木寒鸦图》

[![临朱耷《枯木寒鸦图》](preview.png)](cold-crows.png)

[临摹稿 PNG](cold-crows.png) · [固定笔迹](layers.json.gz) · [绘画源码](crows.mjs) · [作品集](../README.md)

2026-12-26。以朱耷《枯木寒鸦图》为范本的程序化水墨临摹。左枝寒鸦仰首，右上寒鸦俯身，另两只相倚在斜枝上。枯干以宽笔和短皴相接，右下留出大片纸白。题款与残印按参考图中可辨的笔迹和轮廓近似临写。重绘无需参考图。

笔路按 438 × 839 的坐标编写，在 [crows.mjs](crows.mjs) 中将坐标和笔宽放大 5 倍。画布和高清图均为 2190 × 4195，预览为 876 × 1678。库修订为 `01ae571184a579289445d11b5436ce68e66b6447`。

## 笔迹与层序

`layers.json.gz` 解压后是按绘制顺序排列的 `[名称, InkScene]` 数组，共 17 层、10,904 道普通笔触和 319 次铺染。各层的种子由 `81201 + id * 71` 确定，固定的 `id` 见 `paint()` 的 `steps` 表。局部用笔的种子保存在各绘画模块中。

| 层 | 内容 | 源码 |
| --- | --- | --- |
| 1–10 | 地面、枯干、斜枝、树冠与树皮皴擦 | [地面](footing.mjs)、[枯干](winter-wood.mjs)、[枝杈](limbs.mjs)、[树冠](crown.mjs)、[树皮](bark.mjs)、[接枝](finishing.mjs) |
| 11–16 | 四只寒鸦、点睛和题款 | [高处与左枝](upper.mjs)、[斜枝双鸦](pair.mjs)、[点睛](finishing.mjs)、[题款](colophon.mjs) |
| 17 | 右上两方印与左下残印 | [印章](colophon.mjs) |

[共用笔法](strokes.mjs)负责侧锋、铺染与短皴。Canvas 2D 使用 `classic` 配置，绝对时间 8 秒，`paperTexture` 为 0。每组首层清屏，分别取得树木、鸦与题款、印章的墨量。[纸墨合成](sizing.mjs)使用种子 `174490` 生成纸纹，并处理墨边、纸色和朱印。固定笔迹不含这一步的像素结果。

## 回放与比较

安装项目依赖后，在仓库根目录运行以下命令。

```sh
npm run build
node works/cold-crows/studio.mjs
```

打开[本地服务](studio.mjs)打印的地址，按 Ctrl+C 停止服务。[回放页](studio.html)默认读取固定笔迹，加 `?source` 从源码重绘。用 `?plain` 或 `?source&plain` 在白底上直接叠画全部笔迹，跳过纸墨合成，印章也显示为黑色。

高清图由 Node.js 24.21.0 和 `@napi-rs/canvas` 1.2.1 导出，预览由高清图缩小。比较不同版本的画面时请固定 Canvas 后端、画布尺寸和纸墨设置。

## SHA-256

| 文件 | 校验值 |
| --- | --- |
| `cold-crows.png` | `d25c70a4dae7917848b0d0636e0f5b04b1033dfe93366935863d2a8073bdc146` |
| `preview.png` | `7bc0065efb36e41dec93b4b142d9fd4664f17c12197cf8aabd2f850ddd115caf` |
| `layers.json.gz` | `2c3573af10b4a47cf49349e65a937a490ee86400f37caade78814ec9f0dbbee0` |
| 解压后的 `layers.json` | `85f90d770c15f6842b6a18a6f45154ead74affee565e2fdef808332537058af6` |
