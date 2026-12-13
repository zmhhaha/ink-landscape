# B01 一笔多折：首轮结果

2026-12-13 · [设计](design.md) · [场景规格](specs/ink-landscape-techniques/spec.md)

**建议作为示例配方保留。** 同一笔可以一处圆转、另一处折出，不需要改动渲染器或增加公开参数。这里改变的是转角轮廓，并未模拟笔毫翻转。作者判断待记录。

## 怎样复用

运行 `npm run dev` 后访问 [mixed-turns-study.html](../../../examples/mixed-turns-study.html)。每行左边是原尺寸，右边是同一张图中两处转角的两倍放大。甲乙按行笔顺序命名，H1 从右向左。

从仓库根目录的 ES 模块可直接使用[示例配方](../../../examples/mixed-turns.mjs)：

```js
import { primaryTurns } from './examples/mixed-turns-fixtures.mjs';
import { compileMixedTurns } from './examples/mixed-turns.mjs';

const source = primaryTurns();
const original = compileMixedTurns(source);
const roundFirst = compileMixedTurns({ ...source, round: ['jia'] });
const roundSecond = compileMixedTurns({ ...source, round: ['yi'] });
```

继续编辑时保留带节点 ID 和选择清单的源稿，不将生成点当成原节点。清空清单即可从原稿重建。样本固定了墨色、时长等条件，暂不作为通用笔法文档接口。

## 观察

- S1：A 的上下两折都硬。B 上端圆厚，下端仍能利落折出；C 保住上端的棱，落到下端再转出。两版内缘均能接住，未见拆笔接缝。若用来画枝干，我倾向 B；强调岩脊尖顶时倾向 C。
- H1：换行进方向、角间距和笔宽后仍能独立切换。B 在右侧转得较紧，C 左下角较舒展。外缘仍有少量细丝，未见主墨中断。
- 未选角的作者坐标、压力及进出方向不变，但路径总长改变后，采样和毫束相位会变化。不能据此保证未选处像素不变。

## 工程核对

基于 `69f2ad5` 工作树，Chrome 159、Canvas 2D，参数见设计。两组源笔均为 4 点，只圆一处后为 20 点，都圆为 36 点，始终只落一笔。空选择和两处全选分别与现有保留折角、整笔圆转的 PNG 一致。JSON 重建图版一致，1.55、0.5、1.55 秒乱序回放一致。

S1 的 A/B/C 平均耗时为 7.31/7.04/5.42 ms，H1 为 7.48/11.15/5.69 ms。每组 10 次，含编译与新画布绘制，不含图像导出，不作为性能结论。

[专项测试](../../../tests/mixed-turns.test.mjs)覆盖相邻选角、调整清单顺序、插入节点、清空选择、零压与坏输入。全仓 280 项测试、类型检查与 21 项浏览器检查通过。仓库外证据见项目归档 `20261213/mixed-turns/`。
