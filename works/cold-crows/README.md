# 临朱耷《枯木寒鸦图》

[![临朱耷《枯木寒鸦图》整幅重绘](preview.png)](cold-crows.png)

[高清重绘图](cold-crows.png) · [固定笔迹](layers.json.gz) · [绘画源码](scroll.mjs) · [作品集](../README.md)

2026-12-26。依据故宫博物院藏[《朱耷枯木寒鸦图轴》](https://digicol.dpm.org.cn/iView?id=5f8a3e4158664de286207a294f358d95&v=1)（新00108969）整幅重绘。左枝一鸦仰首，树梢一鸦俯身，两只都露出眼白。斜枝后鸦偏首露双目，前鸦敛目。枯干以宽笔和短皴相接，右侧垂枝收成几缕干笔。题款与残印按可辨笔迹近似临写。

## 笔迹与层序

含装裱的画幅按 1290 × 2400 坐标起稿，坐标与笔宽放大 2 倍。画布和高清图均为 2580 × 4800，预览为 860 × 1600。绘图库修订为 `f237324220908b5ee077a593e67ca405fd1f618a`。

`layers.json.gz` 解压后是按绘制顺序排列的 `[名称, InkScene]` 数组，共 16 层、6,476 道普通笔触和 288 次铺染。各层种子为 `108969 + i * 509`，其中 `i` 从 0 开始。局部用笔的种子保存在各模块中。

| 层 | 内容 | 源码 |
| --- | --- | --- |
| 1–2 | 岸线、地面与断桩 | [岸石与断木](scroll-bank.mjs) |
| 3–9 | 主干、枝杈、树冠、悬枝与树皮皴擦 | [枯木](scroll-wood.mjs) |
| 10–14 | 四只寒鸦与眼喙细笔 | [四鸦](scroll-birds.mjs) |
| 15–16 | 题款、右上两方印与左下残印 | [款印](scroll-marks.mjs) |

[共用笔法](strokes.mjs)负责侧锋、铺染与短皴。Canvas 2D 使用 `classic` 配置，绝对时间 8 秒，`paperTexture` 为 0。[合成程序](scroll.mjs)分别取得树木、鸦身、题款和印章的墨量，在透明底上绘制点睛层，用种子 `256117` 生成纸纹与装裱边。固定笔迹不含合成后的像素，回放无需加载原作或临摹稿图片。

## 回放与比较

安装项目依赖后，在仓库根目录运行以下命令。

```sh
npm run build
node works/cold-crows/studio.mjs
```

打开[本地服务](studio.mjs)打印的地址，按 Ctrl+C 停止服务。[回放页](studio.html)支持以下版本。

| 地址参数 | 画面 | 数据来源 |
| --- | --- | --- |
| 无参数 | 整幅重绘 | [固定笔迹](layers.json.gz) |
| `?source` 或 `?scroll` | 整幅重绘 | [整幅重绘源码](scroll.mjs) |
| `?original` | [初稿](original/cold-crows.png)，2190 × 4195，17 层 | [初稿固定笔迹](original/layers.json.gz) |
| `?original&source` | [初稿预览](original/preview.png)对应的画面 | [初稿源码](crows.mjs) |
| `?study` | 四鸦局部重绘，2190 × 4195，18 层 | [初稿构图](crows.mjs)与[四鸦习作](gaze.mjs) |

添加 `plain` 参数（如 `?plain` 或 `?original&plain`）可在白底上直接叠画笔迹，跳过纸墨合成，印章也显示为黑色。

高清图由 Node.js 24.21.0 和 `@napi-rs/canvas` 1.2.1 导出，预览由高清图缩小。比较不同版本的画面时请固定 Canvas 后端、画布尺寸和纸墨设置。

## 整幅重绘文件的 SHA-256

| 文件 | 校验值 |
| --- | --- |
| `cold-crows.png` | `af284b33f6d391d62f0053b6bd347162a4a86a40bf5770fdb0b938f1ee61964c` |
| `preview.png` | `e22111699ffed61369c6f45983eeae19bf7d62d320bc93fe42d93306ca8c85f3` |
| `layers.json.gz` | `0659dfadd935a0c144b0bb06c93caa8171b18dffd3c22ff6cda59b85a7ed866d` |
| 解压后的 `layers.json` | `9ce73e56cb204c9cda1374916a733cc349c5b0cd870bc7037274b632a4b5f925` |
