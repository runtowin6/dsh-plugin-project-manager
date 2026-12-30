# dsh-plugin-project-manager

DSH 插件：左侧栏「项目管理」入口 + 跨项目待办看板。项目、待办、优先级与层级关系保存在同一份 JSON 数据里，页面与 Agent 工具共享。

## 功能

- 左侧栏全局入口「项目管理」（位于「插件」与「自动化任务」之间）
- **周维度甘特图**（页面顶部）：按 ISO 周展示各项目的时间进度；格内数字为该周到期条数，颜色取该周最高优先级（红/黄/绿），逾期格加红色描边，当前周列高亮，并显示整体完成百分比
- **周统计节点**（项目待办区上方）：每个周一个节点，显示 `完成数/总数`，有逾期显示红点；点击节点可按周筛选待办，再点一次或点「全部」取消筛选
- **卡片式任务预览**：每个大需求/独立需求渲染为一张卡片（`.pm-task-card`），网格排列；卡片内包含勾选框、标题、优先级角标、截止状态标签、备注（两行省略）、结果块、子需求列表与底部操作条（＋子需求 / ✎ 编辑 / 选择 / 删除）；子需求超过 4 条时默认折叠为「还有 n 条子需求」
- **每行卡片数量可选**：列表上方 `每行` 分组提供 `自动 / 2 / 3 / 4 / 5`（`自动` = `repeat(auto-fill, minmax(278px, 1fr))`，其余为内联 `repeat(N, minmax(0, 1fr))`），选择写入 `localStorage`（`dsh.project-manager.columns`），挂载时读取
- **未完成 / 已完成分界线**：两块卡片分区渲染——未完成网格独立，已完成区为 `.pm-done-section`，顶部 `.pm-divider`（两侧横线 + 中间「已完成 N 项」胶囊按钮，点击展开/收起）；分界线不在卡片网格内，不会与未完成卡片混排
- **大需求 / 子需求**：待办可挂在一个顶层「大需求」下形成子需求（一层）；卡片内以紧凑行展示子需求（可勾选、编辑、调优先级），卡片显示「子需求 x/y」进度
- **排列规则固定**：未完成（高 → 中 → 低）→ 已完成（高 → 中 → 低）。`sortTodos` 的第一关键字永远是状态（`todo` 在前、`done` 在后），第二关键字才是优先级；卡片、卡片内子需求、`pm_overview` 输出三处一致（`sortForDisplay`）
- **优先级角标 + 弹出菜单**：卡片右上红/黄/绿角标（高/中/低），**点击弹出「高 / 中 / 低」三选一菜单**（当前值带 ✓，fixed 定位、点外部或 Esc 关闭），直接点选即可设置；`排序` 分组只影响「同状态、同优先级」内部的次序：`优先级`（默认，同级按截止日期）/ `截止日期`（同级按优先级），两者都保留「未完成优先」
- **多选批量改优先级**：卡片底部「选择」勾选多条，勾选后列表上方出现批量操作条（已选 N 项 → 设为高/中/低 · 全选可见 · 清除选择），一次请求写盘
- **待办可编辑**：点击卡片标题或底部 ✎ 编辑，可修改标题、截止日期、优先级、所属大需求、备注、**结果 / 结论**（备注与结果都是多行输入框）；保存/取消
- **结果可回看**：填写过「结果」的待办会在卡片里显示绿色的「结果」块，默认两行省略，点「展开」看全文（多行保留换行）；已完成分组里同样可见
- **已完成可折叠**：已完成的待办默认收进分界线下方的「已完成 N 项」（点击展开/收起，状态记在 localStorage），展开后同样以卡片展示；大需求若还有未完成子需求则留在主列表
- 其他：多项目切换、新增/删除项目、勾选完成、删除待办、截止状态标签（逾期/今天/3 天内）、12 秒自动刷新
- Agent 工具（与页面共享同一数据源）：
  - `pm_overview`：查看项目待办（含优先级标记、子需求缩进、按周节点）
  - `pm_add_project`：新建项目
  - `pm_add_todo`：添加待办/子需求（支持 `priority` 高/中/低、`parent` 大需求标题）
  - `pm_set_priority`：设置某条待办优先级
  - `pm_update_todo`：编辑待办（标题 / 截止日期 / 优先级 / 所属大需求 / 备注 / **结果**）
  - `pm_complete_todo`：标记完成（若为大需求会连同子需求一起完成；可顺带用 `result` 记录完成结果）

## 结构

```
dsh-plugin-project-manager/
├── package.json          # dsh.bundle.patch + dsh.client 声明
├── cordis.patch.yml      # bundle 补丁层：插入 project-manager 条目
└── lib/
    ├── index.js          # Host 侧：JSON 存储、/api 路由、Agent 工具
    └── client.js         # 浏览器侧：侧栏入口 + 甘特图 + 待办面板
```

## 数据

- 数据文件：`~/.dsh/project-manager/projects.json`（`$DSH_HOME` 存在时使用 `$DSH_HOME/project-manager/projects.json`）
- 写入采用「临时文件 + rename」原子替换；所有操作串行化
- 页面接口：`POST /api/project-manager/state`，走 DSH Connection 的鉴权 Fetch 路由（仅当前 owner 浏览器会话可用）
- 兼容旧数据：读取时会自动补齐 `priority`（默认中）、`parentId`（默认 null）与 `result`（默认空字符串），保存时升级为 version 2

## 数据模型

```jsonc
{
  "version": 2,
  "updatedAt": "2026-11-06T02:11:42.979Z",
  "projects": [
    {
      "id": "project-xxx",
      "name": "FM595",
      "color": "#4d6bfe",
      "note": "改板项目",
      "createdAt": "...",
      "todos": [
        {
          "id": "todo-parent",
          "title": "M2 概要设计评审准备",       // 大需求（顶层）
          "deadline": "2026-11-20",
          "status": "todo",                     // todo | done
          "priority": "high",                   // high(红) | medium(黄) | low(绿)
          "parentId": null,                     // 顶层为 null
          "note": "",
          "result": "",                          // 结果 / 结论（多行文本，可空）
          "createdAt": "...",
          "completedAt": null
        },
        {
          "id": "todo-child",
          "title": "整理评审议题清单",           // 子需求
          "deadline": "2026-11-18",
          "status": "todo",
          "priority": "medium",
          "parentId": "todo-parent",            // 指向同一项目内的顶层待办
          "note": "",
          "result": "",                          // 结果 / 结论（多行文本，可空）
          "createdAt": "...",
          "completedAt": null
        }
      ]
    }
  ]
}
```

层级规则：只支持一层（子需求下不能再挂子需求）；父级必须存在且为顶层；删除大需求会级联删除其子需求；完成大需求会级联完成其子需求。

页面请求动作：`state` / `createProject` / `renameProject` / `deleteProject` / `addTodo` / `updateTodo` / `setTodoPriority` / `setTodosPriority`（批量）/ `toggleTodo` / `setTodoStatus` / `deleteTodo`，均返回 `{ ok: true, state, ... }` 或 `{ ok: false, error }`。

## 截图

![项目管理面板：左侧栏入口与周甘特图](assets/screenshot-1.png)

![周甘特图、周节点与任务卡片](assets/screenshot-2.png)

## 安装

仓库：<https://github.com/runtowin6/dsh-plugin-project-manager> · Release：<https://github.com/runtowin6/dsh-plugin-project-manager/releases>

在 DSH 中把该插件作为 bundle 安装到 profile（任选一种来源）：

```powershell
# 从 GitHub Release 下载 tgz 后安装（无需克隆仓库）
curl.exe -L -o dsh-plugin-project-manager-0.2.0.tgz https://github.com/runtowin6/dsh-plugin-project-manager/releases/download/v0.2.0/dsh-plugin-project-manager-0.2.0.tgz
dsh plugin add .\dsh-plugin-project-manager-0.2.0.tgz

# 从 npm 安装（发布后）
dsh plugin add dsh-plugin-project-manager

# 从 Git 安装（固定到 v0.2.0 tag，或换成具体 commit）
dsh plugin add github:runtowin6/dsh-plugin-project-manager#v0.2.0

# 本地开发：link 方式
pnpm add "link:C:\path\to\dsh-plugin-project-manager"
```

也可以在 DSH 的「插件 → Add plugin」中填写包名、Git 地址、tgz 或本地目录的绝对路径；安装后刷新/重启 DSH，左侧栏会出现「项目管理」。

### 打包分发

```powershell
pnpm pack        # 生成 dsh-plugin-project-manager-<version>.tgz
```

npm 发布：

```powershell
npm publish --access public
```

要求：`package.json` 不能有 `"private": true`，包名在 npm 上全局唯一。

### 元信息

- `locale/en.json` / `locale/zh.json`：插件标题、描述与详情文档路径
- `icon.svg`：插件图标；`icon-180.png`：180×180 位图图标（供列表/商店使用）
- `docs/DETAIL.md` / `docs/DETAIL.zh.md` + `docs/preview.svg`：详情页预览图
- `screenshots.json`：插件列表截图清单（`assets/screenshot-1.png`、`assets/screenshot-2.png`）


## 说明

- 浏览器侧是手写的 DSH 模块包（`window.__ModuleLoader__.load({ id, factory })`），只依赖平台内置的 `react`，不需要额外构建步骤。
- 样式全部使用 DSH 主题 token（`--dsw-*`），跟随明暗主题。
- 面板注册：`sidebar.panellist`（`id: project-manager`）+ `main`（`key: project-manager`），点击侧栏行即选中同名主面板。
- 周口径：ISO 周（周一开始），横轴标签形如 `W45 11/02`。
