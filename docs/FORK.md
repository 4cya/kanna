# Fork 维护说明

本文件记录当前 fork 相对上游 `jakemor/kanna` 的个性化改动、同步规则和禁止合并项。后续每次 fork 改动或上游同步都要更新本文件。

- 上游基线：`e3bff93`（0.91.0）
- 当前维护分支：`main`
- 上游远端：`upstream https://github.com/jakemor/kanna.git`
- 发布包：`bun run check` 后 `bun pm pack`，服务器用 `~/kanna-server/update.sh` 更新

## 目标与约束

- 仅维护 Web 和 PWA，不使用 macOS/iOS 原生壳。
- 保留 Kanna 名称和 logo。
- UI 只暴露 Claude Code；其他 provider adapter 保留在服务端。
- 不连接任何官方服务：遥测、自更新、Cloud 配对、Changelog、skills.sh 搜索、上游 git 归属。
- 分享使用自托管静态目录，路径和公网前缀由环境变量提供。
- 敏感域名、密码、密钥只放在服务器配置或环境变量中，不写入仓库。
- 字体设置按浏览器本地存储，不同步到服务端。
- 会话目录默认使用单一工作目录，不再为场景单独建目录。

## 改动登记

| 提交 | 需求 | 主要文件 | 回归检查 |
|---|---|---|---|
| `fc03293` | 关闭遥测 | `src/server/analytics.ts`、`src/shared/analytics.ts`（删除） | 启动日志、`analytics` 测试 |
| `904e90d`、`621be77` | 移除自更新、nightly、fleet 链接 | `update-manager*`、`nightly*`、`useUpdateRestart.ts`、`cli*` | 启动、退出、设置页 |
| `49ce550` | 移除 Kanna Cloud 配对 UI | `MachineSwitcher.tsx`、`CloudSection.tsx`、设置注册表 | 设置页、侧边栏 |
| `44b2b4c`、`be65136` | 移除 Changelog 和 skills.sh 搜索 | `ChangelogSection.tsx`、`SkillsSection.tsx`、`skills.ts` | 设置页、Skills 页 |
| `5864021` | 移除上游 git 归属 | `attribution*`、`harness-instructions.ts`、`diff-store.ts` | 提交信息、提示词测试 |
| `a1fae89` | 自托管分享，稳定 slug `chat-<chatId>` | `standalone-export.ts`、`export-viewer/` | 连续分享两次、分享页链接 |
| `f624def` | Enter 发送并兼容 IME | `ChatInput.tsx` | 桌面、触屏、中文输入法 |
| `389e117` | 会话菜单 Copy Session ID | `Menus.tsx`、`useChatCommands.ts`、`App.tsx` | 右键菜单、剪贴板 |
| `0ba3aca` | UI 收窄为 Claude Code，移除 Pi 配置 | `UI_PROVIDERS`、`ProvidersSection.tsx`、`DefaultModelsDialog.tsx` | 设置页、模型选择 |
| `d556014` | 设备本地字体配置，移除导航栏分享按钮 | `deviceFontsStore.ts`、`GeneralSection.tsx`、`ChatNavbar.tsx` | 字体四行设置、终端热更新 |
| `5fb0067` | 反向代理下信任转发头 | `cli-runtime.ts` | 公网域名登录 |
| `0485f56` | 新会话页列表带右键菜单 | `EmptyStateProject.tsx` | 新会话页右键 |
| `a02c8d1` | 模型列表显示渠道、Max 可用、重复行去重 | `provider-catalog.ts`、`ChatPreferenceControls.tsx`、`ComposerHarnessMenu.tsx` | 模型列表、触发按钮、Max |
| `d798b5e` | 隐藏 Model Registry UI；模型下拉加宽；远端隐藏 Expose；magpie 生图审批 | `ProvidersSection.tsx`、`PortsWidget.tsx`、`agent.ts`、`ToolApprovalMessage.tsx` | 设置页、Ports 菜单、生图确认/拒绝 |
| `34cfbf7`、`e54304c` | 禁止承诺式收尾；先调用后汇报 | `harness-instructions.ts` | 协调者与普通会话实测 |
| `9518ad3` | 中转模型上下文按 CLI 实测窗口显示 | `src/shared/types.ts` | 中转模型表盘 |
| `cd68001` | 有序列表不裁切；Chats 列表标题占满；移除行悬停 Fork/Archive | `index.css`、`thread-detail-label.tsx`、`ThreadRow.tsx`、`KannaSidebar.tsx` | 序号气泡、Chats 列表、右键菜单 |
| `d7d554d`、`ce841fd` | 上游 diagram canvas 修复（cherry-pick） | `visualization-canvas.ts` | 可视化图测试 |
| `ceea4c7` | 上游子会话禁止向用户提问（cherry-pick `6fc22aa`） | `agent.ts`、`agent-to-agent.ts`、各 adapter | `agent.test.ts`、`agent-to-agent.test.ts` |
| `3ffa08b` | 上游 Pinned 会话排序（cherry-pick `8b37463`） | `chat-order.ts`、相关列表组件 | 排序相关测试 |
| `bb7ac44` | 上游查看器单开与 1 小时自动关闭（cherry-pick `9963b8f`） | `viewer` 相关状态与组件 | 查看器测试 |
| `cd22706` | 上游请求密钥前按名称检查 env 文件（cherry-pick `056ce77`） | `harness-instructions.ts`、`kanna-secret-tools.ts`、`secrets.test.ts` | `secrets.test.ts`、`harness-instructions.test.ts` |
| `9128204` | 上游移除单会话并发子会话上限（cherry-pick `b411b3f`） | `orchestrator.ts`、`orchestrator.test.ts` | `orchestrator.test.ts` |
| `3d39a4e` | 新增时间线 Notes 记事本页面 | `notes.ts`、`NotesPage.tsx`、`protocol.ts`、`ws-router.ts` | `notes.test.ts`、`ws-router.test.ts`、`bun run check` |
| `79dc96c` | 修复中转模型同一渠道折叠为一个条目 | `src/shared/types.ts`、`provider-catalog.test.ts` | `provider-catalog.test.ts` |
| `8ba1818` | 合并服务器端登录会话持久化与 PWA viewport 修复 | `auth.ts`、`server.ts`、`App.tsx`、`index.css`、`appViewport.ts` | `auth.test.ts`、`appViewport.test.ts` |

## 上游同步流程

1. `git fetch upstream main`，查看 `git log --oneline main..upstream/main`。
2. 按类别筛选：peer/云端、密钥链、Web UI、排序、会话编排、Codex、版本号。
3. 只 cherry-pick 与 Claude、自托管、本地使用相关的提交；逐条处理冲突，保留本文件登记的 fork 改动。
4. 运行 `bunx tsc --noEmit`、相关 `bun test` 文件、`bun run check`。
5. 本地验证后在 `main` 提交，更新本文件的登记表和已合入上游提交列表。
6. 需要发布时执行打包、上传、`update.sh`，并检查生产健康接口。

### 已合入的上游提交

- `7136e40`、`e89f843` → `d7d554d`、`ce841fd`
- `6fc22aa` → `ceea4c7`
- `8b37463` → `3ffa08b`
- `9963b8f` → `bb7ac44`
- `056ce77` → `cd22706`
- `b411b3f` → `9128204`

## 明确不同步的上游内容

- kanna.sh 账号、主机器控制其他机器、peer socket、只读远程会话相关提交。
- 官方云端地址、隧道控制面相关逻辑。
- 仅 Codex 相关的修复（当前 UI 不使用 Codex）。
- 与 peer 强耦合的密钥链改动。
- 纯版本号升级提交。
