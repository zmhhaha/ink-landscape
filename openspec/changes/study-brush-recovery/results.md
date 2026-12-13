# B02 调锋复正：首轮结果

2026-12-13 · [设计和固定输入](design.md) · [验收规格](specs/ink-landscape-techniques/spec.md)

**建议保留为可选的创作配方。** 要从擦面转向勾线，B 的细线更贴近作者的锋尖路径。仍需铺擦时 A 保有较厚的笔腹。两种选择不互相取代，作者判断待记录。

## 看图与使用

运行 `npm run dev`，打开 [brush-recovery-study.html](../../../examples/brush-recovery-study.html)。可切换轨迹，红实线为输入锋尖，青虚线为接触中心，二者重合表示居中。图版底部为主笔同位置两倍裁切。

从仓库根目录的 ES 模块调用[配方](../../../examples/brush-recovery.mjs)：

```js
import { makeRecoveryPair } from './examples/brush-recovery.mjs';
import { recoverySamples } from './examples/brush-recovery-fixtures.mjs';
const { source } = recoverySamples()[0];
const { held, recovered } = makeRecoveryPair(source);
// held.result、recovered.result 各是一笔；各自的 recipe 可独立重建。
```

调整源稿的 `from`、`to` 指定复正区间，`side` 指定初始侧用量。原控制不能含显式侧用指令。配方不改压力、角度或墨量，不替作者选择动作时机。区间过短、动作中反向加压等情况未作审美验证。

## 观察

下表为沿局部法线的有符号接触中心偏距，单位为场景坐标。70% 处仍有压力，排除了单靠离纸收尖导致的假回中。

| 样本 | 32% 处 A、B | 70% 处 A / B | 观察 |
| --- | ---: | ---: | --- |
| S1 横擦 | 13.418 | 5.122 / 0 | B 顺势提回锋尖，细线不断，过渡区未见墨团。 |
| S2 恒压 | 11.554 | 11.554 / 0 | 不减压力也能复正。B 外缘有可见的缓弯，适合换锋，不宜用作直边。 |
| P1 纯中锋 | 0 | 0 / 0 | 两版 RGB 差异为 0 像素。 |
| H1 反侧斜挑 | -11.181 | -4.268 / 0 | 锁定区间后换例。B 腰部收得更清，向右上挑出；A 厚实感更强。 |

## 工程检查

基于 `69f2ad5` 工作树，Chrome 159、Canvas 2D。复正段偏距绝对值与半宽均无反弹；到 88% 处 B 仍居中。既有接触模型同时改变侧移和展宽，这不是笔毫物理模拟。

四组图版重复输出一致，标准笔法文档经 JSON 重建后，2 秒完整图及 1.5、0.5、1.5 秒乱序回放一致。每版 20 次编译和新画布绘制，横擦 A/B 均值 3.67/4.84 ms，斜挑 6.69/5.52 ms，不推断性能优劣。[8 项专项测试](../../../tests/brush-recovery.test.mjs)、全仓 288 项测试、类型检查及 21 项浏览器检查通过。

项目外归档 `20261213/brush-recovery/` 保留主图、换例、两张轨迹图、原始测量和试验脚本。未改公共接口或默认渲染，未回放整画。
