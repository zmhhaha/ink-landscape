# 笔墨山水库规格

从 2026-12-13 起，规格随本仓库版本管理。当前约定见[笔墨山水主规格](specs/ink-landscape-techniques/spec.md)，新想法先写入 `changes/`，不直接当作已实现行为。

本地初版依据[仓库需求摘要](../docs/requirements.md)、现有实现和作者确认的验收口径整理，沿用能力名 `ink-landscape-techniques`。未核对旧远端全文，不是远端备份。旧设计和试验报告保留其当时的背景与结论。

## 优化次序

每次只回答一个笔墨问题。以下是研究顺序，不是已经具备的能力。

| 顺序 | 方向 | 先看哪一笔 | 不接受的代价 |
| --- | --- | --- | --- |
| 1 | [提按与回弹](changes/study-brush-pressure-release/design.md) | 中锋按重再提，笔腹能否稍留、笔尖仍收得住？ | 全笔加粗、提离后拖墨 |
| 2 | 笔锋聚散与转折 | 同一折笔的内缘能否接住、外缘能否顺势翻锋？ | 把作者的折角磨圆或挪动笔路 |
| 3 | 笔内墨量 | 长笔由润入枯，前段重按是否影响后段留墨？ | 用整笔变淡或固定渐变代替 |
| 4 | 飞白与毫束 | 枯处有连有断，主墨能否带过去？ | 孤立墨块、齐断、湿笔破碎 |
| 5 | 湿接与渗化 | 同样两笔相交，未干和干后能否分辨？ | 整图模糊、硬圈、远处变脏 |
| 6 | 起笔与收笔 | 对照露锋与藏锋，起收是否有方向、轻重？ | 每笔都加相同的尖尾或顿点 |
| 7 | 皴擦和点叶 | 换一组骨线，笔群是否仍有疏密、主次？ | 靠加笔或固定模板补救 |

[中锋提按与回弹首轮结果](changes/study-brush-pressure-release/results.md)经[受托复评](changes/refine-twelve-studies/early-review.md)保留原版。[普通宽笔飞白首轮](../docs/feibai-study.md)未切默认，第 4 步从已有反例继续。日常优化不要求回放整画。

## 可以补哪些笔法

[笔法扩展候选表](changes/plan-brush-technique-expansion/design.md)列出 4 项新方向和 8 项已有能力深化，附[逐项验收场景](changes/plan-brush-technique-expansion/specs/ink-landscape-techniques/spec.md)。截至 2026-12-14，12 项均已完成至少一轮对照。完成试验不表示已采纳，也不改变公共入口或默认画法。

[B01 一笔多折试验结果](changes/study-mixed-turns/results.md)：用现有局部手势按源节点选择圆转，已核对两条笔路，保留为可选配方。

[B02 调锋复正试验结果](changes/study-brush-recovery/results.md)：用现有侧用通道从铺擦接回中锋，对照横擦、恒压与反侧斜挑，保留为可选配方。

[B03 裹锋与铺毫试验结果](changes/study-tuft-spread/results.md)：对照默认、全程裹锋和局部铺毫。中段可展开再聚回，弯处仍有平行刷纹。保留实验，默认不变。

[B04 绞锋与捻转试验结果](changes/study-brush-twist/results.md)：同一初始偏载下重墨可以换侧、回归，但外毫交叉痕明显。仅作实验。

[B05 逆锋推行](changes/study-brush-push/results.md) · [岩棱与树皮](../examples/brush-push-study.html)：用可编辑压力和供墨定位阻力，复顺后回到原接触，短段仍有起伏感。

[B06 分锋复聚试验结果](changes/study-tuft-split/results.md)：短擦中两侧副毫先后分合，贴合墨边后尾丝收住。长扫只见一侧短隙，保留实验，不切默认。

[B06 第二轮：副毫离纸与复触](changes/study-tuft-lift/results.md)：细支先离、粗支后离，短擦的弧圈能打开，回弧与首轮接近。保留实验，不切默认。

[B07 偏蘸与一笔浓淡试验结果](changes/study-brush-dip/results.md)：同量初始供墨下能随笔锋换侧，叶面前段偏弱，石面外毫仍有硬线。保留实验，不切默认。

[B08 疾徐相间、B09 顿驻与再行](changes/study-brush-rhythm/results.md) · [交互对照](../examples/brush-rhythm-study.html)：单笔显露速度和驻锋可控，末帧不变，停驻不反复加墨。

[B10 空收与实回](changes/study-brush-finish/results.md) · [横收与竖收](../examples/brush-finish-study.html)：沿同一轨迹提离或实回，新增墨痕局限在笔尾。

[B11 牵丝与映带、B12 双勾共锚与遮让](changes/study-brush-pairs/results.md) · [藤线、邻叶、竹叶与花瓣](../examples/brush-pairs-study.html)：显式牵丝可取消，双勾共用起合点，保留作者留出的缺口。

2026-12-14 六项联合验证：316 项 Node 测试、类型检查、21 项浏览器回归、14 项 OpenSpec 严格校验通过。对照页另在浏览器逐项检查，证据留在仓库外 `20261214/brush-six/`。

## 基础笔墨优化

[笔内水墨交融首轮](changes/study-brush-mixing/results.md) · [交融对照页](../examples/brush-mixing-study.html)：相邻束交换本身改善有限，在连续底墨内柔化束边后，叶面与回弧的硬条纹减弱，外缘长丝仍在。保留实验。

[沿笔程耗墨首轮](changes/study-brush-depletion/results.md) · [耗墨对照页](../examples/brush-depletion-study.html)：同压后段能体现前段重按的耗墨，短笔不变。转弧内侧仍有孤立墨片，留给毫束聚散与接触研究，默认不变。

[笔毫聚散与接触首轮](changes/study-tuft-cohesion/results.md) · [聚散对照页](../examples/tuft-cohesion-study.html)：外毫根部局部接回墨边，转弧孤片减少，反扫仍见平行细线，部分白隙缩短。保留实验，默认不变。

[笔锋受力与回弹：同峰释压](changes/study-brush-rebound/results.md) · [回弹对照页](../examples/brush-rebound-study.html)：短按和持续重按在相同峰值后有不同收势，离纸后重置。短按峰部仍硬，保留实验，默认不变。

[宣纸吸墨与渗化首轮](changes/study-paper-wicking/results.md) · [渗化对照页](../examples/paper-wicking-study.html)：单笔能向邻近纸白渗墨，湿接双线减轻，半干与干叠的区别也缩小。保留实验，默认不变。

[皴擦与点叶组合首轮](changes/study-brush-balance/results.md) · [枝石对照页](../examples/brush-balance-study.html)：两组骨线的交界墨色分别减轻 20% 和 27%，全画变化不到 1%。部分交叠叶仍显透，保留实验，默认不变。

2026-12-14 六项基础试验均已完成首轮对照。353 项 Node 测试、类型检查、21 项浏览器回归、20 项 OpenSpec 严格校验通过。各项独立试验，未合成默认画法。

[《松風溪釣》六项整画对照](changes/study-integrated-landscape/results.md) · [交互复核](../examples/integrated-landscape.html)：同源试稿在近岸皴叶与山居湿接处有变化，选区外和联合重绘差异为零。长皴尾段仍偏淡，默认不变。

[《松風溪釣》二轮长皴与湿叠](changes/study-landscape-tones/results.md) · [分笔对照](../examples/integrated-landscape.html?study=tones)：两笔长皴尾段墨色增加约 30% 至 34%，右岸浓湿叠印的整画差异较小，未切默认。

[《松風溪釣》三轮右岸积墨](changes/study-bank-depth/results.md) · [原序分层对照](../examples/bank-depth.html)：校准普通宽皴转湿皴的输入，石面深墨占比从 22.35% 降至 9.92%。点苔上沿仍偏密，只保留试验。

[《松風溪釣》四轮点苔与石脊](changes/study-bank-moss/results.md) · [苔团对照](../examples/bank-moss.html)：固定落点，山居旁及邻坡两团的脊带增暗均减少，部分副点偏淡。保留试验。

[《松風溪釣》五轮苔点起收](changes/study-moss-touch/results.md) · [点形对照](../examples/bank-moss.html?study=touch)：提按让两组苔点都有起重与收重，配合斜扁锋和枯湿后石脊遮盖未加重。个别重端仍硬，保留试验。

[《松風溪釣》六轮苔点轮廓与毫束](changes/study-moss-contact/results.md) · [接触对照](../examples/bank-moss.html?study=contact)：同一笔迹下重端折角减轻，两组笔腹纹带反差降低，分笔墨色变化小于 1%。局部仍有硬边，保留试验。

[十二项局部修订](changes/refine-twelve-studies/results.md) · [分项图版](../examples/refine.html) · [五项早期试验复评](changes/refine-twelve-studies/early-review.md)：保留两项可选配方、限定一项、暂不采纳两项。原作与公共默认不变。

[整画渲染收尾](changes/finish-landscape-rendering/results.md) · [三幅整画对照](../examples/landscape-profile.html)：统一可选配置、透明墨层、限额缓存与包入口验证。默认仍为 classic。

## 维护方式

1. 在 `changes/<变更名>/` 写 `proposal.md`（为什么改）、`design.md`（怎样对照）、`specs/<能力名>/spec.md`（新增或修改的要求和场景）及 `tasks.md`（逐项验证）。
2. 在仓库根运行 `openspec validate --all --strict`。没有全局 CLI 时可用 `npx --yes @fission-ai/openspec@2.4.1 validate --all --strict`（Node 22.20+，仅规格工具，不改变库的运行要求）。
3. 通过验证并确认采纳后再归档，核对主规格差异。未采纳的候选只留实验结论，不合入主规格。公共接口和默认输出变化需要独立决定。

图像证据按 [AGENTS.md](../AGENTS.md) 存放在仓库外；[作品集](../works/README.md)保存单独选定的原作，不随实验覆盖。
