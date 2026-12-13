# 松風溪釣

[![松風溪釣](preview.png)](songwind.png)

[原画 PNG](songwind.png) · [固定笔迹](layers.json.gz) · [绘画源码](songwind.mjs) · [作品集](../README.md)

2026-12-13。原作所用库修订为 `dd5dfea9e58a0370a893fc67ce0d8ee64e0ce68d`。逻辑画幅 1620 × 1080，原画 3240 × 2160，预览 1296 × 864。原画和预览均为作品导出，不是页面截图。

## 保存内容

- [songwind.mjs](songwind.mjs) 组织山势、云根、岸石、松枝、江面和层序。分层种子写在各次 `layer()` 调用中。[山居](house.mjs)、[钓舟](skiff.mjs)和[题款](letter.mjs)分别可编辑。
- `layers.json.gz` 是原始 JSON 的无损 gzip 压缩，解压后是按绘制顺序排列的 `[名称, InkScene]` 数组。各层独立使用笔迹 ID。共 11 层、26,291 笔普通笔触、770 次铺染，不含带 `brush` 的控制笔或湿墨过程。
- [studio.html](studio.html) 保留 Canvas 2D 合成与额外纸纹。绝对时间 8 秒，仅首层清屏，`paperTexture` 为 0.04，另加种子 11517 的纸面颗粒。纸纹后处理不在笔迹数据内。

## 回放与比较

安装项目依赖后，在仓库根目录运行：

```sh
npm run build
node works/songwind/studio.mjs
```

[本地预览脚本](studio.mjs) 打印两个地址，仅提供读取，不写回作品。按 Ctrl+C 停止。

| 地址后缀 | 输入 | 用途 |
| --- | --- | --- |
| `/` | 固定笔迹 | 只使用当前库渲染旧笔迹，隔离生成算法变化。 |
| `/?source` | 原始绘画源码 | 用当前库重新生成并渲染，观察整体变化。 |
| `/?plain`、`/?source&plain` | 对应上述两种输入 | 关闭内置和额外纸纹，便于观察飞白、断口和叠墨。 |

做渲染对照时，两版都用固定笔迹、相同纸纹开关和同一浏览器环境。只在同一环境比较像素，不承诺跨后端逐像素相同。请勿用新版输出覆盖原画。

## SHA-256

| 文件 | 校验值 |
| --- | --- |
| `songwind.png` | `d2419cec73771ce2a65e06ef1b01a0a019dea5bf97a71b0a998b4dee3bbafca3` |
| `preview.png` | `161070c6014f08280bf1f532dbc4b0866fb0131d5ec4c27fcc1d471cf8a20140` |
| `layers.json.gz` | `a366973740ebebf38c46b7ec204767e78618aad0461791566a2baa647fc980b9` |
| 解压后的 `layers.json` | `9d96bccba93fd3f43b7c30bdbe1c11ad18227e7657668724eaabfa04c7c34859` |
