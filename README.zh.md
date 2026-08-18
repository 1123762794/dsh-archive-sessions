# dsh-archive-sessions

**DeepSeek Harness 的「归档会话管理」面板插件。**

在**设置页**新增一个「归档会话」页面，用来管理被归档（隐藏）的会话：

- **已归档**：列出当前所有已归档会话，可**查看**其中最近的对话内容，或**恢复**回侧栏。
- **全部**：列出所有会话并标注归档状态，可一键**归档**（从侧栏隐藏）。
- 列表数据来自 Web 界面自身的实时快照（`useSessions` / `useWorkspaces`），和侧栏同源、必然有值，且**响应式**——归档/恢复后自动更新，无需手动刷新。

> 为什么做这个插件：DSH 内置界面只提供了「归档」（侧栏右键菜单），归档后的会话会从所有分组视图隐藏，且**没有任何查看或恢复的入口**。本插件补上这缺口。

## 功能

- 设置页新增「归档会话」页（`settings.section`，独立 id，追加式，不覆盖任何现有页面）。
- **已归档 / 全部** 两个标签，带实时计数。
- 每行显示：标题（无标题显示 ID 的工作区名）、工作区路径、会话 ID。
- 操作：**查看**（读取该会话最近的文字内容）、**归档**、**恢复**。
- 列表响应式：操作后立即反映，无需刷新。

## 安装

### 通过 GitHub（本仓库）

```bash
dsh plugin --profile web add github:1123762794/dsh-archive-sessions
```

然后**重启一次 `dsh web`**，让 bundle 层加载，即可在 设置 → 归档会话 看到面板。

### 手动（编辑 profile 文件）

1. 添加依赖：

```jsonc
// ~/.dsh/profiles/web/package.json
{
  "dependencies": {
    "dsh-archive-sessions": "github:1123762794/dsh-archive-sessions"
  }
}
```

2. 添加插件行（本仓库自带 `cordis.patch.yml`——可将其中的行合并进你的 profile 的 `cordis.patch.yml`，或用上面的 `dsh plugin` 命令自动完成）：

```yaml
# ~/.dsh/profiles/web/cordis.patch.yml
- insert:
    - id: dsh-archive-sessions
      name: dsh-archive-sessions
```

3. 在 profile 目录执行 `pnpm install`，然后重启 `dsh web`。

## 工作原理

| 层 | 文件 | 作用 |
| --- | --- | --- |
| Host | `lib/index.js` | 在 webServer 注册三条路由：`POST /archive-do`（归档）、`POST /archive-restore`（恢复）、`GET /archive-preview`（查看内容）；归档走与系统 `workspaceRegistry.archiveSession` 相同的持久化路径，恢复走 `storageDomain` 的 `workspace` 域全局写路径 |
| Client | `lib/client.js` | 手动编写的 bundle（`window.__ModuleLoader__.load`），在 `settings.section` 注册「归档会话」页；列表来自 `useSessions` / `useWorkspaces` 快照，动作通过 `fetch` 调用上面三条路由 |
| Bundle | `cordis.patch.yml` | 同时挂载 host / client 两半的加载器行 |

**关于「恢复」**：DSH 公开 API 目前只有归档（`archiveSession`），没有取消归档的方法。本插件通过 `storageDomain` 打开 `workspace` 域、把会话 id 从全局 `archivedSessionIds` 集合中移除——这与系统自身 `archiveSession` 的写入路径完全一致，所以**立即落盘**，且 Web 客户端会收到 `host/archived-sessions-changed` 事件**实时恢复显示**。唯一注意：宿主进程内存里的注册表索引要到下次 `dsh web` 重启才完全同步（重启后永久恢复生效，不会反复）。

## 兼容性

- DeepSeek Harness `0.1.0-rc.6`（web profile）。
- 依赖宿主侧的 `workspaceRegistry` / `storageDomain` / `sessionQuery` 服务（均为 DSH 核心服务）。

## 开发

client bundle 按标准线格式手写，无需构建步骤：

```bash
node --check lib/index.js
node --check lib/client.js
```

## License

MIT
