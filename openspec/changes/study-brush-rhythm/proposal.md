## Why

[B08、B09](../plan-brush-technique-expansion/design.md) 关注的是同一笔何时行至何处。已有涩行、驻转样片调整压力和接触，不能验证时间上的迟速与停驻。

## What Changes

- 比较匀速和先徐后疾；另在折前比较连续行进与短暂停驻后再行。
- 只为单条笔迹映射绝对显露时间，不改变作者的源点、时长、用墨或其他笔迹。

## Capabilities

### Modified Capabilities

- `ink-landscape-techniques`：增加 B08 与 B09 独立的单笔时序验收场景。

## Impact

仅内部纯函数、交互试纸和测试。保留既有渲染器和公共入口，不模拟速度影响用墨，不把驻锋解释为加压。
