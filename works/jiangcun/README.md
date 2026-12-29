# 临唐寅《江村高士图》

[![临唐寅《江村高士图》第二稿](preview.png)](jiangcun.png)

[高清图](jiangcun.png) · [固定笔迹](layers.json.gz) · [绘画源码](jiangcun.mjs) · [作品集](../README.md)

2026-12-29。第二稿按 900 × 2097 的参考图起稿，保留暖褐绢色和经纬细纹，略去原件上的折痕。题款、淡印和人物细节依可辨笔势临写。绘制时不加载参考图。

这次重新分开了峰顶碎岩、瀑布转折和近岸松枝的笔路。比对原画时，先避开空绢和折痕，再按局部明暗走向拟合短笔，沿岩缝、树影和瓦檐补墨或提白。[短笔数据](accents.mjs)每行记录一笔的起点、终点、笔宽和带符号的墨量百分比，负值表示提白。[行笔与洇染](relief.mjs)控制侧锋转向、提按和墨在绢上的散开程度。

## 本地回放

安装项目依赖后，在仓库根目录运行以下命令。

```sh
npm run build
node works/jiangcun/studio.mjs
```

打开终端打印的本地链接。[回放页](studio.html)默认按源码试画 900 × 2097 的预览。选择“固定笔迹”可按收录时的图层回放，选择“源码重绘”可查看修改后的笔路。两种高清模式均输出 2700 × 6291 的整幅。按 Ctrl+C 停止本地服务。

| 地址参数 | 笔迹来源 | 尺寸 |
| --- | --- | --- |
| 无参数 | 源码试画 | 900 × 2097 |
| `?full` | [第二稿固定笔迹](layers.json.gz) | 2700 × 6291 |
| `?full&source` | 源码重绘 | 2700 × 6291 |

## 修改画稿

[绘制与合成](jiangcun.mjs)中的 `paint(lib, ratio)` 生成按顺序排列的 `[名称, InkScene]`，共 20 层、68,107 道笔触和 1,028 次铺染。各层使用固定种子。可将这些数据保存为 JSON，读取后传给 `render(ctx, lib, layers)`。画布尺寸应与图层一致。不同 Canvas 后端和绘制尺寸的墨边会有细微差别。

回放时保留图层名。`modelling`、`fissures` 和 `stipple` 依次画出石面及树团、转折、细点。`retouch` 在中性灰底上记录最后的提白与复勾。`seals` 独立着朱色。

| 画面 | 源码 |
| --- | --- |
| 峰顶、山腰、远谷与溪口 | [heights.mjs](heights.mjs) |
| 峭壁、层岩与三叠瀑布 | [falls.mjs](falls.mjs) |
| 浅滩、远林、江心小岛和近岸 | [river.mjs](river.mjs) |
| 松干、杂木、细枝与点叶 | [pines.mjs](pines.mjs) |
| 扁舟、水榭与人物 | [lodge.mjs](lodge.mjs) |
| 题款与朱印 | [verse.mjs](verse.mjs) |

山石的皴擦、勾线与点苔见 [stone.mjs](stone.mjs)。树木、舟屋和款印共用[笔法工具](../cold-crows/strokes.mjs)。

## 复现参数

绘图库修订为 `ab2b9da5ee9c24395ee19733b3a66921585fa290`。各层种子为 `524716 + 137 * i`，其中 `i` 从 0 开始。局部笔路的种子保存在对应模块中，绢纹种子为 `167095`。Canvas 2D 使用 `classic` 配置，绝对时间为 8 秒，`paperTexture` 为 0。

高清图由 Node.js 24.21.0 和 `@napi-rs/canvas` 1.2.1 导出，笔路坐标和笔宽均为起稿时的三倍。收录的预览图从高清图等比缩小，和回放页直接试画的小图有细微差别。

## 文件校验值（SHA-256）

| 文件 | 校验值 |
| --- | --- |
| `jiangcun.png` | `aea82bd80cb6ca1323bd509fb43ac2f080b4b0c9191273b776711aa8fe4b2a01` |
| `preview.png` | `d91101b7a963a164c7be594d409c273916f1510f51c11a3fec7950d87490fd20` |
| `layers.json.gz` | `a7de38b554d3b18c8e76519d7e5e500116296f16cc3669f2abfa98afe744488b` |
