# 宿主 0.3.0 适配记录

> **状态**：适配分支 `feat/host-0.3` 已完成并通过全量验证，**尚未合并**。
> `main` 仍钉 `0.2.2-rc.5` 线，用户侧不受影响。
> **记录时点**：2026-12-12（宿主 `next` = `0.3.0-rc.1`，`latest` = `0.2.2-rc.5`）。

本文记录「0.3.0 到底改了什么、我们改了什么、为什么这么改、还有什么没做」。
写它的目的是让下一个人（或下一次的自己）不必重新挖一遍。

## 一、兼容性判定：不兼容，且安装路径曾经断掉

上游把 `next` tag 打到了 `0.3.0-rc.1`（2026-12-12T11:59:11Z），而 `latest` 仍是 `0.2.2-rc.5`。
本包当时声明 `engines.dsh: ">=0.2.2-rc.3 <0.3.0-0"`，按 semver 排除整个 0.3.0 序列：

```
0.3.0-rc.1 satisfies >=0.2.2-rc.3 <0.3.0-0  →  false
```

宿主的兼容门是硬拦——`dsh-app-boot` 的判定逻辑（`lib/index.js:7992-7995`，0.3.0 未变）：

```js
if (Object.hasOwn(engines, "dsh")) {
  const range = engines.dsh
  return satisfies(runtimeVersion, range) ? {} : { "engines.dsh": range }
}
```

**当时的现实风险**：README 的三处安装命令用的是 `@next`。上游改 tag 之后，新用户照文档执行会装上 `0.3.0-rc.1`，然后被我们自己的兼容门拒绝——安装路径是断的。
已在 `b6ba44f` 止损：全部钉成 `@deepseek-ai/dsh@0.2.2-rc.5`，并说明为什么不跟随漂移的 tag。

## 二、破坏面

### 装配面（`cordis.patch.yml`，5 项）

| # | 问题 | 官方 0.3.0 的答案 |
|---|---|---|
| 1 | `engines.dsh` 排除 0.3.0 | 范围改 `>=0.3.0-rc.1 <0.4.0-0`；peer 用同范围，dev/runtime 精确钉 |
| 2 | `agent-preset-registry` 用 `insert` | base 0.3.0 的 `cordis.patch.yml:185` 已有同 id 占位行（`disabled: true`）→ 必须改**覆盖式**启用，否则重复 id |
| 3 | `@deepseek-ai/dsh-tool-cordis/host` 子路径被移除 | 功能已并入 `dsh-cordis-host-runner`（其 lib 内注册 inspect providers）→ 删掉该行 |
| 4 | `@deepseek-ai/dsh-tool-executor-ptc` 整包消失 | 换成 `@deepseek-ai/dsh-tool-registry-ptc`（官方 ptc 预设同款） |
| 5 | cordis `~4.1.0`→`~4.2.0`、schemastery `~3.19.0`→`~3.20.0`、cordis-plugin-* `1.1`→`1.2`/`1.3` | 升版本线 |

### 代码面（初始 24 个类型错误，9 个文件）

| 性质 | 位置 | 修法 |
|---|---|---|
| `SessionStore.fork()` 移除、`SessionForkSource` 不再导出 | `src/adapter/sessions.ts` | **删 `forkSession`** —— 全仓（含 vision-ask）无消费者；`/fork` 实际走 `forkAgentSpec` → `agents.create({ seed })`，那条路本来就不依赖 `sessions.fork` |
| `foldRequestHeader` 随 `request-header` 子模块消失 | `src/preset-surface.ts` | 新建 `src/adapter/request-header.ts` 本地重建（见下） |
| `Session` 从可用的值退化为纯 type | `src/ui/app.ts` | 删掉 `Session.prototype.snapshotEvents` 版本守卫（0.3.0 无 prototype，职责归 `engines.dsh`） |
| `todo/write` 事件族整体移除 | `src/statusline.ts` | 删除 decompose 阶段分支（todos 改走 `sessionProjections`，无事件即无法判定，按「数据缺失→该段省略」降级） |
| 测试基建：`SessionStore` 拆包、`executor-native`→`registry-native`、`ToolsService.schemas`→`getAll` | 3 个 composition spec | 跟随改名 |

`request-header` 的取舍说明：0.3.0 把 `canonicalHeader` / `headerEquals` 搬到了 `@deepseek-ai/dsh-session-store`，但**唯独没搬 `foldRequestHeader`**。本包选择自建两个纯函数而非新增 peer 依赖——每个 peer 都是安装期冲突面。若更担心规则漂移，改成复用宿主的 `canonicalHeader` 只需几行。

## 三、根因：一个缺失的服务提供者

三个 composition spec 与 `session-manager.spec` 的失败**共用一个根因**，且表现为 10 秒超时而非断言失败：

```
Error: Cannot find package '@deepseek-ai/dsh-session-data'
  imported from .../dsh-session-store/lib/index.js
```

`@deepseek-ai/dsh-session-store` 在 0.3.0 里消费一个叫 **`sessionData`** 的服务（其运行时出现 8 次），该服务由独立插件 **`@deepseek-ai/dsh-session-data-persisted`** 提供（base 0.3.0 的 `cordis.patch.yml:149` 正是这一行）。

测试 fixture 手工拼的最小服务树没有这一行 → `SessionStore` 的 inject 永不满足 → `await ctx.loader.await()` 永不 resolve → 每个用例撞满 10s 超时、TUI 输出为空。

**修复**：三个 fixture 各加两行（cordis.yml 一行 + modules map 一项），并把 `dsh-session-data` / `dsh-session-data-persisted` 加进 devDependencies。
单独验证 `loader-composition` 时 5 failed → **5 passed**，证实假设。

> 这条是整次适配最关键的一处判断：类型错了、import 对了、包名改了，都救不了装配期少一个服务提供者。

## 四、验证矩阵

| 检查 | 结果 |
|---|---|
| `tsc --noEmit`（主项目） | **0 错误** |
| `npm run typecheck`（含 vision-ask） | **0 错误** |
| `vitest`（164 spec） | **164/164 文件，2866 passed / 1 skipped** |
| `tests/bundle-contract.spec.ts` | 14/14 |
| 真机：`plugin add` 到 0.3.0-rc.1 profile | **成功**（36s，兼容门放行） |
| 真机：TUI 启动 | **成功**——装配 spinner 后渲染出输入框 `❯ █` 与 `normal` 模式徽标 |

「0.3.0 宿主下能装配出 TUI」由 `tests/loader-composition.spec.ts` 的真实 Loader 装载 + 真机启动双重证明。

## 五、app.ts 结构评估（结论：不拆）

| 实测项 | 数值 |
|---|---|
| `src/ui/app.ts` | **4316 行 / 115 个可调用成员 / 88 个类内方法** |
| 直接被测试调用的成员 | **20 个**（`dispose` 421 次、`attach` 245、`handleSubmit` 156 占大头） |
| `handleStreamEvent` 触及的依赖 | **25+**（投影/计量/工具态/fluency/提交队列/git/LSP/会话/生命周期） |

三个关键判断：

1. **`handleStreamEvent` 不是「一组方法」，是事件汇聚点**。每个子系统在这里挂一个分支，抽出去等于把 app.ts 的半个骨架搬走，注入对象 25 项。
2. **`commitRows` 内部回调 `this.handleStreamEvent`** 重放 backlog —— 反向依赖，抽出需连带搬回调。
3. **`rerenderHistory` 横跨 overlay 与两个引擎**（`overlay.activeId()`、`commit.reset()`、`live.reset()`），不是纯渲染逻辑。

**结论**：`app.ts` 保持单体，拆分收益小于回归风险。`docs/architecture.md` 里「约 3.6k 行」的表述已漂移（实际 4316 行），后续拆分计划若重启需先重标定基准。

## 六、已完成的重构（与宿主适配无关，可单独 cherry-pick）

| 提交 | 内容 | 验证 |
|---|---|---|
| `c8f295f` | 推理段落状态聚合：`reasoningText`/`reasoningStartedAt`/`lastReasoningBlock`/`reasoningExpanded` 4 个字段 → 1 个 `reasoning` 对象，**37 处引用**收进单一所有权边界 | 全量前后逐字一致（163/163、2860 passed） |
| `00f71da` | `commitRows` 的切片边界抽成纯函数 `chunkRows`（`src/ui/row-chunk.ts`）+ **6 条边界单测** | 164/164、2866 passed（新增 6 条，原 2860 无变化） |

`chunkRows` 抽出的意义：分块重放只能经 `mountSession` / `rerenderHistory` 两条重装配路径触发，而切片 off-by-one 恰恰是首尾断言抓不到的缺陷（首行末行都在，只有边界那行消失）。纯函数化后边界可逐条钉死。
顺带修掉一个隐患：原实现在 `size ≤ 0` 时死循环，现在退化为单块。

## 七、遗留

1. **`session-manager.spec.ts` 有 1 个 skip**（`AgentModel` 的 seed 恢复）。0.3.0 改为 `Session.fromData(data, { mode })`，`SessionData` 需实现 `append/flush/close`。**现在知道正确路径了**：该 data 实例应由 `dsh-session-data-persisted` 的服务创建——与第三节是同一件事。这条语义目前无自动化覆盖。
2. **`commitRows` 主体行为无直接测试**。抽出的是切片边界；递进、epoch 中断、backlog 回放三段仍只能靠挂载会话间接覆盖。要继续需先解决「长 `user/message` 经 transcript 渲染后行数不达预期」的问题（折行逻辑的坑，非分块逻辑的坑）。
3. **`turn/end` 摘要行的会话切换守卫无法可靠测试**。它防的是竞态（`flushStream().then()` 落地前切会话），写出来必然是 flaky 源。若要覆盖，应改为把「是否仍属同一会话」的判定抽成纯函数。
4. **退出路径未验证**：真机冒烟时 `/exit` 与 `Ctrl+Q` 都没能让进程退出（40s 内），原因未定位——可能是 expect 的按键注入问题，也可能是真实缺陷。
5. **node 版本偏低**：宿主 0.3.0 要求 `^24.22.3 || >=26.13.1`，本机 `24.22.2`，`npx` 报 `EBADENGINE`（未阻断）。
6. **`pnpm dlx` 的构建确认会挡住启动**：pnpm 12 每次 `dlx` 都会弹「Choose which packages to build」，TUI 根本轮不到启动。`install-tui.sh` 里的 `allowBuilds` 处理只覆盖 `plugin add` 阶段，**覆盖不到 `dlx` 启动阶段**——这是脚本层面需要补的洞。

## 八、合并建议

**现在不合并。** `latest` 仍是 `0.2.2-rc.5`，跟上去等于把用户的稳定宿主换成 rc。
建议等 0.3.0 转正为 `latest` 后合并，届时应只剩验收工作。

合并时需同步：
- `docs/architecture.md` 的 app.ts 行数（3.6k → 4316）
- `ADAPTER.md` 里「`@deepseek-ai/cordis` 仍钉 `~4.1.0`」→ `~4.2.0`
