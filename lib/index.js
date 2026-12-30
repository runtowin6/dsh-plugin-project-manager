/**
 * 项目管理插件 · 主机侧（Host half）
 *
 * 职责：
 * 1. 维护跨项目待办数据（单一 JSON 数据源，UI 与 Agent 工具共用）；
 *    - 待办支持优先级（high/medium/low → 红/黄/绿）
 *    - 待办支持一层「大需求 → 子需求」层级（parentId）
 * 2. 通过 Connection 的精确 Fetch 路由 `/api/project-manager/state`
 *    为浏览器 UI 提供读写接口（带浏览器会话鉴权，仅 owner 可访问）；
 * 3. 向 Agent 注册项目管理工具（pm_overview / pm_add_project /
 *    pm_add_todo / pm_set_priority / pm_complete_todo）。
 *
 * @module dsh-plugin-project-manager
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Cordis 插件名（Loader 条目 id 使用 project-manager）。 */
export const name = 'project-manager'

/** 先确保工具注册表存在；页面路由在 connection 服务就绪后再挂载。 */
export const inject = ['tools']

const TODO_OPEN = 'todo'
const TODO_DONE = 'done'
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const PROJECT_COLORS = ['#4d6bfe', '#00a884', '#f59f00', '#e8590c', '#ae3ec9', '#1098ad', '#e03131', '#5c7cfa']
const PRIORITY_IDS = ['high', 'medium', 'low']
const PRIORITY_LABEL = { high: '高', medium: '中', low: '低' }
const PRIORITY_ICON = { high: '🔴', medium: '🟡', low: '🟢' }
const PRIORITY_ALIASES = {
  high: 'high',
  medium: 'medium',
  low: 'low',
  高: 'high',
  中: 'medium',
  低: 'low',
  紧急: 'high',
  红: 'high',
  黄: 'medium',
  绿: 'low',
}

/** 数据文件：$DSH_HOME/project-manager/projects.json（默认 ~/.dsh 下）。 */
const DSH_HOME = (process.env.DSH_HOME && process.env.DSH_HOME.trim()) || join(homedir(), '.dsh')
const DATA_FILE = join(DSH_HOME, 'project-manager', 'projects.json')

function nowIso() {
  return new Date().toISOString()
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function formatDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function dayDiff(from, to) {
  const parse = (s) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((parse(to) - parse(from)) / 86400000)
}

function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = (copy.getDay() + 6) % 7
  copy.setDate(copy.getDate() - offset)
  return copy
}

function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

/** ISO 周信息：周序号按 ISO 周规则，key 形如 2026-W45。 */
function weekInfo(dateKey) {
  const date = parseDateKey(dateKey)
  const start = startOfWeek(date)
  const thursday = addDays(start, 3)
  const isoYear = thursday.getFullYear()
  const yearStart = new Date(isoYear, 0, 1)
  const week = Math.floor((thursday - yearStart) / 86400000 / 7) + 1
  const end = addDays(start, 6)
  return {
    key: `${isoYear}-W${pad2(week)}`,
    label: `W${week}`,
    startKey: formatDateKey(start),
    endKey: formatDateKey(end),
    rangeLabel: `${pad2(start.getMonth() + 1)}/${pad2(start.getDate())}–${pad2(end.getMonth() + 1)}/${pad2(end.getDate())}`,
  }
}

function deadlineWords(todo) {
  if (!todo.deadline) return '无截止日期'
  if (todo.status === TODO_DONE) return `已完成（截止 ${todo.deadline}）`
  const today = todayKey()
  if (todo.deadline === today) return `截止 ${todo.deadline}（今天）`
  if (todo.deadline < today) return `截止 ${todo.deadline}（逾期 ${dayDiff(todo.deadline, today)} 天）`
  const days = dayDiff(today, todo.deadline)
  return days <= 3 ? `截止 ${todo.deadline}（${days} 天后）` : `截止 ${todo.deadline}`
}

/** 首次使用时写入的示例项目和示例待办。 */
function seedState() {
  const createdAt = '2026-01-01T01:00:00.000Z'
  const todo = (id, title, deadline, priority, extra) => ({
    id,
    title,
    deadline,
    priority,
    parentId: null,
    status: TODO_OPEN,
    note: '',
    createdAt,
    completedAt: null,
    ...extra,
  })
  const sampleParent = todo('todo-sample-1', '发布准备', '2026-02-10', 'high', {
    note: '示例大需求：可以把子需求挂在这里',
  })
  return {
    version: 2,
    updatedAt: nowIso(),
    projects: [
      {
        id: 'project-sample',
        name: '示例项目',
        color: PROJECT_COLORS[0],
        note: '示例项目 · 可直接重命名或删除',
        createdAt,
        todos: [
          sampleParent,
          todo('todo-sample-2', '整理需求清单', '2026-02-03', 'high', {
            note: '示例子需求：勾选完成、编辑或调整优先级',
            parentId: 'todo-sample-1',
          }),
          todo('todo-sample-3', '评审会议', '2026-02-06', 'medium', {
            parentId: 'todo-sample-1',
          }),
          todo('todo-sample-4', '创建第一个正式项目', null, 'low', {
            note: '点击右上角「+ 新建项目」开始管理自己的待办',
          }),
          {
            id: 'todo-sample-5',
            title: '安装插件并打开「项目管理」面板',
            deadline: '2026-01-01',
            priority: 'low',
            parentId: null,
            status: TODO_DONE,
            note: '',
            createdAt,
            completedAt: '2026-01-01T10:00:00.000Z',
          },
        ],
      },
    ],
  }
}

function normalizePriority(value) {
  if (value === undefined || value === null || value === '') return 'medium'
  const raw = String(value).trim().toLowerCase()
  if (PRIORITY_IDS.includes(raw)) return raw
  return PRIORITY_ALIASES[raw] || PRIORITY_ALIASES[String(value).trim()] || 'medium'
}

function normalizeTodo(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('待办记录格式非法')
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (title === '') throw new Error('待办记录缺少标题')
  const status = raw.status === TODO_DONE ? TODO_DONE : TODO_OPEN
  const deadline = typeof raw.deadline === 'string' && DATE_RE.test(raw.deadline) ? raw.deadline : null
  return {
    id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : newId('todo'),
    title,
    deadline,
    status,
    priority: normalizePriority(raw.priority),
    parentId: typeof raw.parentId === 'string' && raw.parentId !== '' ? raw.parentId : null,
    note: typeof raw.note === 'string' ? raw.note : '',
    result: typeof raw.result === 'string' ? raw.result : '',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : null,
  }
}

function normalizeProject(raw, index) {
  if (!raw || typeof raw !== 'object') throw new Error('项目记录格式非法')
  const projectName = typeof raw.name === 'string' ? raw.name.trim() : ''
  if (projectName === '') throw new Error('项目记录缺少名称')
  const todos = Array.isArray(raw.todos) ? raw.todos.map(normalizeTodo) : []
  const byId = new Map(todos.map((todo) => [todo.id, todo]))
  // 只允许一层「大需求 → 子需求」：父级必须存在且自身没有父级，否则降为顶层。
  for (const todo of todos) {
    if (todo.parentId === null) continue
    const parent = byId.get(todo.parentId)
    if (!parent || parent.id === todo.id || parent.parentId !== null) {
      todo.parentId = null
      continue
    }
  }
  return {
    id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : newId('project'),
    name: projectName,
    color:
      typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
        ? raw.color
        : PROJECT_COLORS[index % PROJECT_COLORS.length],
    note: typeof raw.note === 'string' ? raw.note : '',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    todos,
  }
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.projects)) {
    throw new Error('数据文件格式非法：应为 { projects: [...] }')
  }
  const projects = raw.projects.map(normalizeProject)
  const seen = new Set()
  for (const project of projects) {
    if (seen.has(project.name.toLowerCase())) throw new Error(`数据文件中项目名重复：${project.name}`)
    seen.add(project.name.toLowerCase())
  }
  return { version: 2, updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(), projects }
}

/** 串行化的 JSON 文件存储；每次操作都重新读取文件，保证外部手动修改可见。 */
class ProjectStore {
  constructor(file) {
    this.file = file
    this.chain = Promise.resolve()
  }

  exclusive(task) {
    const run = this.chain.then(task, task)
    this.chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  /** 只读快照。 */
  read() {
    return this.exclusive(async () => clone(await this.load()))
  }

  /**
   * 读-改-写。回调返回的值会随结果一并返回给调用方。
   * @param {(state: object) => unknown} fn 修改 state 的回调（同步）。
   */
  mutate(fn) {
    return this.exclusive(async () => {
      const state = await this.load()
      const outcome = await fn(state)
      state.updatedAt = nowIso()
      await this.save(state)
      return { state: clone(state), outcome }
    })
  }

  async load() {
    try {
      const raw = await readFile(this.file, 'utf8')
      return normalizeState(JSON.parse(raw))
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        const state = seedState()
        await this.save(state)
        return state
      }
      if (error instanceof SyntaxError) {
        throw new Error(`数据文件不是合法 JSON：${this.file}`)
      }
      throw error
    }
  }

  async save(state) {
    await mkdir(dirname(this.file), { recursive: true })
    const tmp = `${this.file}.${process.pid}.tmp`
    await writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    await rename(tmp, this.file)
  }
}

function findProjectByName(state, projectName) {
  const target = String(projectName || '').trim().toLowerCase()
  if (target === '') return undefined
  return state.projects.find((project) => project.name.toLowerCase() === target)
}

function findProjectById(state, projectId) {
  return state.projects.find((project) => project.id === projectId)
}

function createProjectRecord(state, projectName) {
  const name = String(projectName || '').trim()
  const project = {
    id: newId('project'),
    name,
    color: PROJECT_COLORS[state.projects.length % PROJECT_COLORS.length],
    note: '',
    createdAt: nowIso(),
    todos: [],
  }
  state.projects.push(project)
  return project
}

function createTodoRecord(input) {
  return {
    id: newId('todo'),
    title: String(input.title || '').trim(),
    deadline: input.deadline || null,
    status: input.status === TODO_DONE ? TODO_DONE : TODO_OPEN,
    priority: normalizePriority(input.priority),
    parentId: input.parentId || null,
    note: typeof input.note === 'string' ? input.note : '',
    result: typeof input.result === 'string' ? input.result : '',
    createdAt: nowIso(),
    completedAt: input.status === TODO_DONE ? nowIso() : null,
  }
}

function assertTitle(title) {
  const value = String(title || '').trim()
  if (value === '') throw new Error('待办内容不能为空')
  if (value.length > 200) throw new Error('待办内容过长（最多 200 字）')
  return value
}

function assertProjectName(projectName) {
  const value = String(projectName || '').trim()
  if (value === '') throw new Error('项目名称不能为空')
  if (value.length > 60) throw new Error('项目名称过长（最多 60 字）')
  return value
}

function assertDeadline(deadline) {
  if (deadline === undefined || deadline === null || deadline === '') return null
  const value = String(deadline).trim()
  if (!DATE_RE.test(value)) throw new Error('截止日期格式应为 YYYY-MM-DD')
  return value
}

function childTodosOf(project, parentId) {
  return project.todos.filter((todo) => todo.parentId === parentId)
}

/** 校验 parentId：父级必须存在、自身无父级、且不是自己。 */
function assertParent(project, parentId, todoId) {
  if (parentId === undefined || parentId === null || parentId === '') return null
  const value = String(parentId)
  if (todoId !== undefined && value === todoId) throw new Error('不能把待办设为自己的子需求')
  const parent = project.todos.find((todo) => todo.id === value)
  if (!parent) throw new Error('父需求不存在（可能已被删除）')
  if (parent.parentId !== null) throw new Error('子需求下不能再挂子需求（仅支持一层层级）')
  return parent.id
}

function ok(state, extra) {
  return { ok: true, state: clone(state), ...extra }
}

function fail(message) {
  return { ok: false, error: String(message || '操作失败') }
}

/**
 * 浏览器 UI 与 Agent 工具共用的动作分发。
 * @param {ProjectStore} store 数据存储。
 * @param {object} body 动作负载。
 */
async function applyAction(store, body) {
  const action = body && typeof body === 'object' ? body.action : undefined
  try {
    switch (action) {
      case 'state':
      case undefined:
        return ok(await store.read())

      case 'createProject': {
        const projectName = assertProjectName(body.name)
        const result = await store.mutate((state) => {
          if (findProjectByName(state, projectName)) throw new Error(`项目「${projectName}」已存在`)
          return createProjectRecord(state, projectName)
        })
        return ok(result.state, { projectId: result.outcome.id })
      }

      case 'deleteProject': {
        const result = await store.mutate((state) => {
          const index = state.projects.findIndex((project) => project.id === body.projectId)
          if (index < 0) throw new Error('项目不存在（可能已被删除）')
          return state.projects.splice(index, 1)[0]
        })
        return ok(result.state)
      }

      case 'renameProject': {
        const projectName = assertProjectName(body.name)
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const existing = findProjectByName(state, projectName)
          if (existing && existing.id !== project.id) throw new Error(`项目「${projectName}」已存在`)
          project.name = projectName
          return project
        })
        return ok(result.state)
      }

      case 'addTodo': {
        const title = assertTitle(body.title)
        const deadline = assertDeadline(body.deadline)
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const parentId = assertParent(project, body.parentId)
          const todo = createTodoRecord({ title, deadline, priority: body.priority, parentId, note: body.note })
          project.todos.push(todo)
          return { project, todo }
        })
        return ok(result.state, { todoId: result.outcome.todo.id })
      }

      case 'updateTodo': {
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const todo = project.todos.find((item) => item.id === body.todoId)
          if (!todo) throw new Error('待办不存在（可能已被删除）')
          if (body.title !== undefined) todo.title = assertTitle(body.title)
          if (body.deadline !== undefined) todo.deadline = assertDeadline(body.deadline)
          if (body.note !== undefined) todo.note = String(body.note ?? '')
          if (body.result !== undefined) todo.result = String(body.result ?? '')
          if (body.priority !== undefined) todo.priority = normalizePriority(body.priority)
          if (body.parentId !== undefined) {
            todo.parentId = assertParent(project, body.parentId, todo.id)
            // 如果它原本是父级，挂到别人下面时其子需求上提为顶层。
            if (todo.parentId !== null) {
              for (const child of childTodosOf(project, todo.id)) child.parentId = null
            }
          }
          return todo
        })
        return ok(result.state)
      }

      case 'setTodoPriority': {
        const priority = normalizePriority(body.priority)
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const todo = project.todos.find((item) => item.id === body.todoId)
          if (!todo) throw new Error('待办不存在（可能已被删除）')
          todo.priority = priority
          return todo
        })
        return ok(result.state)
      }

      case 'setTodosPriority': {
        const priority = normalizePriority(body.priority)
        const ids = Array.isArray(body.todoIds)
          ? body.todoIds.filter((id) => typeof id === 'string' && id !== '')
          : []
        if (ids.length === 0) throw new Error('没有选中任何待办')
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const wanted = new Set(ids)
          const updated = []
          for (const todo of project.todos) {
            if (!wanted.has(todo.id)) continue
            todo.priority = priority
            updated.push(todo.id)
          }
          if (updated.length === 0) throw new Error('选中的待办不存在（可能已被删除）')
          return { updated }
        })
        return ok(result.state, { updated: result.outcome.updated.length, priority })
      }

      case 'toggleTodo':
      case 'setTodoStatus': {
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const todo = project.todos.find((item) => item.id === body.todoId)
          if (!todo) throw new Error('待办不存在（可能已被删除）')
          const done = action === 'setTodoStatus' ? body.status === TODO_DONE : todo.status !== TODO_DONE
          todo.status = done ? TODO_DONE : TODO_OPEN
          todo.completedAt = done ? nowIso() : null
          return todo
        })
        return ok(result.state)
      }

      case 'deleteTodo': {
        const result = await store.mutate((state) => {
          const project = findProjectById(state, body.projectId)
          if (!project) throw new Error('项目不存在（可能已被删除）')
          const todo = project.todos.find((item) => item.id === body.todoId)
          if (!todo) throw new Error('待办不存在（可能已被删除）')
          const removedIds = new Set([todo.id, ...childTodosOf(project, todo.id).map((child) => child.id)])
          project.todos = project.todos.filter((item) => !removedIds.has(item.id))
          return { removed: removedIds.size }
        })
        return ok(result.state, { removed: result.outcome.removed })
      }

      default:
        return fail(`未知操作：${String(action)}`)
    }
  } catch (error) {
    return fail(error && error.message ? error.message : error)
  }
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * 与页面一致的排列规则：未完成 → 已完成，同状态内 高 → 中 → 低 → 截止日期 → 标题。
 */
function sortForDisplay(todos) {
  const priorityRank = { high: 0, medium: 1, low: 2 }
  return [...todos].sort((a, b) => {
    if (a.status !== b.status) return a.status === TODO_DONE ? 1 : -1
    const byPriority = (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1)
    if (byPriority !== 0) return byPriority
    const left = a.deadline || '9999-12-31'
    const right = b.deadline || '9999-12-31'
    if (left !== right) return left.localeCompare(right)
    return String(a.title || '').localeCompare(String(b.title || ''), 'zh-Hans-CN')
  })
}

function weeklySummary(project) {
  const groups = new Map()
  for (const todo of project.todos) {
    if (!todo.deadline) continue
    const info = weekInfo(todo.deadline)
    const group = groups.get(info.key) || { info, total: 0, done: 0, open: 0 }
    group.total += 1
    if (todo.status === TODO_DONE) group.done += 1
    else group.open += 1
    groups.set(info.key, group)
  }
  const weeks = [...groups.values()].sort((a, b) => a.info.startKey.localeCompare(b.info.startKey))
  if (weeks.length === 0) return '周节点：无带截止日期的待办'
  return `周节点：${weeks
    .map((group) => `${group.info.label}(${group.info.rangeLabel}) ${group.done}/${group.total}`)
    .join(' · ')}`
}

function overviewText(state, projectFilter) {
  const projects = projectFilter
    ? state.projects.filter((project) => project.name.toLowerCase() === String(projectFilter).trim().toLowerCase())
    : state.projects
  if (projects.length === 0) {
    return projectFilter
      ? `没有找到项目「${projectFilter}」。现有项目：${state.projects.map((p) => p.name).join('、') || '（无）'}`
      : '当前还没有任何项目，可以用 pm_add_project 或 pm_add_todo 创建。'
  }
  const lines = []
  let openTotal = 0
  let overdueTotal = 0
  const today = todayKey()
  for (const project of projects) {
    const open = project.todos.filter((todo) => todo.status === TODO_OPEN)
    const done = project.todos.length - open.length
    openTotal += open.length
    overdueTotal += open.filter((todo) => todo.deadline && todo.deadline < today).length
    lines.push(`## ${project.name}（未完成 ${open.length} / 已完成 ${done}）`)
    if (project.note) lines.push(`说明：${project.note}`)
    const roots = project.todos.filter((todo) => todo.parentId === null)
    const sortedRoots = sortForDisplay(roots)
    if (project.todos.length === 0) lines.push('- （还没有待办）')
    for (const root of sortedRoots) {
      lines.push(todoLine(root, ''))
      for (const child of sortForDisplay(childTodosOf(project, root.id))) {
        lines.push(todoLine(child, '  ↳ '))
      }
    }
    lines.push(weeklySummary(project))
    lines.push('')
  }
  lines.push(`共 ${projects.length} 个项目 · 未完成 ${openTotal} 条 · 逾期 ${overdueTotal} 条`)
  lines.push(`数据文件：${DATA_FILE}`)
  return lines.join('\n')
}

function todoLine(todo, prefix) {
  const mark = todo.status === TODO_DONE ? '✅' : '•'
  const priority = PRIORITY_ICON[todo.priority] || '🟡'
  const resultText = summarizeResult(todo.result)
  return `${prefix}- ${mark}${priority} ${todo.title} — ${deadlineWords(todo)}${todo.note ? `（${todo.note}）` : ''}${resultText}`
}

/** 把「结果」折叠成单行摘要，供 Agent 阅读。 */
function summarizeResult(value, limit = 120) {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
  if (text === '') return ''
  return ` → 结果：${text.length > limit ? `${text.slice(0, limit)}…` : text}`
}

function toolOutput() {
  return {
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: '给模型阅读的结果摘要' },
      },
      required: ['message'],
    },
    render: (_args, value) => [{ type: 'text', text: String((value && value.message) || '') }],
  }
}

/** 按项目名 + 待办标题（可部分匹配）定位一条待办。 */
function locateTodo(state, projectFilter, targetTitle) {
  const target = String(targetTitle || '').trim()
  if (target === '') throw new Error('请提供待办标题')
  const pool = projectFilter
    ? state.projects.filter((project) => project.name.toLowerCase() === String(projectFilter).trim().toLowerCase())
    : state.projects
  if (pool.length === 0) throw new Error(`没有找到项目「${projectFilter}」`)
  const lowered = target.toLowerCase()
  const matches = []
  for (const project of pool) {
    for (const todo of project.todos) {
      if (todo.title.toLowerCase() === lowered) matches.push({ project, todo, rank: 0 })
      else if (todo.title.toLowerCase().includes(lowered)) matches.push({ project, todo, rank: 1 })
    }
  }
  if (matches.length === 0) throw new Error(`没有找到标题包含「${target}」的待办`)
  matches.sort((a, b) => a.rank - b.rank || a.todo.title.length - b.todo.title.length)
  if (matches.length > 1 && matches[0].rank === matches[1].rank) {
    const list = matches
      .slice(0, 8)
      .map((match) => `「${match.todo.title}」（${match.project.name}）`)
      .join('；')
    throw new Error(`「${target}」匹配到多条待办，请写得更具体：${list}`)
  }
  return matches[0]
}

function registerTools(ctx, store) {
  ctx.tools.register({
    name: 'pm_overview',
    description:
      '查看项目待办总览：列出所有项目（或指定项目）的待办、优先级（🔴高/🟡中/🟢低）、层级子需求、完成状态与截止日期，并给出按周统计节点。修改待办前先用它确认项目名和事项名。',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string', description: '只看某个项目；省略则汇总全部项目' },
      },
    },
    output: toolOutput(),
    async execute(args) {
      const state = await store.read()
      return { message: overviewText(state, args.project) }
    },
  })

  ctx.tools.register({
    name: 'pm_add_project',
    description: '新建一个项目（空的待办列表）。如果项目已存在会返回错误。项目名用于后续待办操作。',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '项目名称，例如「示例项目」' },
      },
      required: ['name'],
    },
    output: toolOutput(),
    async execute(args) {
      const projectName = assertProjectName(args.name)
      const result = await store.mutate((state) => {
        if (findProjectByName(state, projectName)) throw new Error(`项目「${projectName}」已存在`)
        return createProjectRecord(state, projectName)
      })
      return { message: `已创建项目「${projectName}」。当前项目：${result.state.projects.map((p) => p.name).join('、')}` }
    },
  })

  ctx.tools.register({
    name: 'pm_add_todo',
    description:
      '添加一条待办（或大需求下的子需求）。可指定项目名、截止日期（YYYY-MM-DD）、优先级（高/中/低 或 high/medium/low）与所属大需求标题。项目不存在时自动创建；父需求不存在时报错并提示现有大需求。',
    parameters: {
      type: 'object',
      properties: {
        project: { type: 'string', description: '项目名称（不存在则自动创建）' },
        title: { type: 'string', description: '待办内容' },
        deadline: { type: 'string', description: '截止日期，格式 YYYY-MM-DD，可省略' },
        priority: { type: 'string', description: '优先级：高/中/低（或 high/medium/low），默认 中' },
        parent: { type: 'string', description: '所属大需求的标题（可部分匹配）；省略则为独立需求' },
        note: { type: 'string', description: '备注，可省略' },
      },
      required: ['project', 'title'],
    },
    output: toolOutput(),
    async execute(args) {
      const projectName = assertProjectName(args.project)
      const title = assertTitle(args.title)
      const deadline = assertDeadline(args.deadline)
      const priority = normalizePriority(args.priority)
      const note = typeof args.note === 'string' ? args.note : ''
      const parentTitle = typeof args.parent === 'string' ? args.parent.trim() : ''
      const result = await store.mutate((state) => {
        let project = findProjectByName(state, projectName)
        const createdProject = project === undefined
        if (!project) project = createProjectRecord(state, projectName)
        let parentId = null
        if (parentTitle !== '') {
          const roots = project.todos.filter((todo) => todo.parentId === null)
          const lowered = parentTitle.toLowerCase()
          const exact = roots.filter((todo) => todo.title.toLowerCase() === lowered)
          const partial = exact.length === 0 ? roots.filter((todo) => todo.title.toLowerCase().includes(lowered)) : exact
          if (partial.length === 0) {
            throw new Error(
              `项目「${project.name}」下没有找到大需求「${parentTitle}」。现有大需求：${roots.map((todo) => todo.title).join('、') || '（无）'}`,
            )
          }
          if (partial.length > 1) {
            throw new Error(`大需求「${parentTitle}」匹配到多条，请写得更具体：${partial.map((todo) => todo.title).join('；')}`)
          }
          parentId = partial[0].id
        }
        const todo = createTodoRecord({ title, deadline, priority, parentId, note })
        project.todos.push(todo)
        return { project, todo, createdProject, parent: parentId === null ? null : project.todos.find((item) => item.id === parentId) }
      })
      const { createdProject, project, todo, parent } = result.outcome
      return {
        message: `${createdProject ? `已新建项目「${projectName}」并` : `已在项目「${projectName}」`}添加${parent ? `子需求「${title}」（属于大需求「${parent.title}」）` : `待办「${title}」`} — ${PRIORITY_LABEL[priority]}优先级 · ${deadlineWords(todo)}`,
      }
    },
  })

  ctx.tools.register({
    name: 'pm_set_priority',
    description: '设置一条待办的优先级（红=高、黄=中、绿=低）。用项目名 + 待办标题定位，标题可部分匹配。',
    parameters: {
      type: 'object',
      properties: {
        todo: { type: 'string', description: '待办标题或其中一段文字' },
        priority: { type: 'string', description: '优先级：高/中/低（或 high/medium/low）' },
        project: { type: 'string', description: '项目名称；省略则在所有项目中查找' },
      },
      required: ['todo', 'priority'],
    },
    output: toolOutput(),
    async execute(args) {
      const priority = normalizePriority(args.priority)
      const projectFilter = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : undefined
      const result = await store.mutate((state) => {
        const match = locateTodo(state, projectFilter, args.todo)
        match.todo.priority = priority
        return match
      })
      const { project, todo } = result.outcome
      return { message: `已把项目「${project.name}」的待办「${todo.title}」优先级设为 ${PRIORITY_LABEL[priority]}（${PRIORITY_ICON[priority]}）。` }
    },
  })

  ctx.tools.register({
    name: 'pm_update_todo',
    description:
      '修改一条待办（可编辑标题、截止日期、优先级、所属大需求、备注、结果）。只传需要修改的字段；标题可部分匹配定位。项目名省略时在所有项目中查找。传空字符串的 deadline 表示清除截止日期，传空字符串或「无」的 parent 表示改为独立需求。要记录「这件事做完了是什么结果」时用 result 字段。',
    parameters: {
      type: 'object',
      properties: {
        todo: { type: 'string', description: '要修改的待办标题（可部分匹配）' },
        project: { type: 'string', description: '项目名称；省略则在所有项目中查找' },
        title: { type: 'string', description: '新的待办标题，省略则不改' },
        deadline: { type: 'string', description: '新的截止日期 YYYY-MM-DD；空字符串表示清除' },
        priority: { type: 'string', description: '新的优先级：高/中/低（或 high/medium/low）' },
        parent: { type: 'string', description: '所属大需求标题；空字符串或「无」表示设为独立需求' },
        note: { type: 'string', description: '新的备注，空字符串表示清除' },
        result: { type: 'string', description: '新的「结果 / 结论」正文（多行可用 \\n），空字符串表示清除；用于记录该待办做完的结果，之后在 pm_overview 与页面里都能看到' },
      },
      required: ['todo'],
    },
    output: toolOutput(),
    async execute(args) {
      const projectFilter = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : undefined
      const result = await store.mutate((state) => {
        const match = locateTodo(state, projectFilter, args.todo)
        const { project, todo } = match
        const changes = []
        if (typeof args.title === 'string') {
          todo.title = assertTitle(args.title)
          changes.push(`标题改为「${todo.title}」`)
        }
        if (args.deadline !== undefined) {
          todo.deadline = assertDeadline(args.deadline === '' ? null : args.deadline)
          changes.push(todo.deadline ? `截止日期改为 ${todo.deadline}` : '清除截止日期')
        }
        if (args.priority !== undefined) {
          todo.priority = normalizePriority(args.priority)
          changes.push(`优先级改为 ${PRIORITY_LABEL[todo.priority]}（${PRIORITY_ICON[todo.priority]}）`)
        }
        if (args.note !== undefined) {
          todo.note = String(args.note ?? '')
          changes.push(todo.note ? `备注改为「${todo.note}」` : '清除备注')
        }
        if (args.result !== undefined) {
          todo.result = String(args.result ?? '')
          changes.push(todo.result ? `结果改为「${todo.result.length > 60 ? `${todo.result.slice(0, 60)}…` : todo.result}」` : '清除结果')
        }
        if (args.parent !== undefined) {
          const parentTitle = String(args.parent).trim()
          if (parentTitle === '' || parentTitle === '无' || parentTitle.toLowerCase() === 'none') {
            todo.parentId = null
            changes.push('改为独立需求')
          } else {
            const roots = project.todos.filter((item) => item.parentId === null && item.id !== todo.id)
            const lowered = parentTitle.toLowerCase()
            const exact = roots.filter((item) => item.title.toLowerCase() === lowered)
            const partial = exact.length > 0 ? exact : roots.filter((item) => item.title.toLowerCase().includes(lowered))
            if (partial.length === 0) {
              throw new Error(`项目「${project.name}」下没有找到大需求「${parentTitle}」。现有大需求：${roots.map((item) => item.title).join('、') || '（无）'}`)
            }
            if (partial.length > 1) {
              throw new Error(`大需求「${parentTitle}」匹配到多条，请写得更具体：${partial.map((item) => item.title).join('；')}`)
            }
            todo.parentId = partial[0].id
            for (const child of project.todos) {
              if (child.parentId === todo.id) child.parentId = null
            }
            changes.push(`挂到「${partial[0].title}」下`)
          }
        }
        if (changes.length === 0) throw new Error('没有提供要修改的字段')
        return { project, todo, changes }
      })
      const { project, todo, changes } = result.outcome
      return { message: `已更新项目「${project.name}」的待办「${todo.title}」：${changes.join('；')}。` }
    },
  })

  ctx.tools.register({
    name: 'pm_complete_todo',
    description:
      '把一条待办标记为已完成（用户告知某事项完成后调用）。如果它是大需求，会连同其所有子需求一起标记完成。用项目名 + 待办标题定位；标题可以写一部分，若匹配到多条会返回候选列表。',
    parameters: {
      type: 'object',
      properties: {
        todo: { type: 'string', description: '待办标题或其中一段文字' },
        project: { type: 'string', description: '项目名称；省略则在所有项目中查找' },
        result: { type: 'string', description: '完成结果 / 结论（可选）：会写入该待办的结果字段，之后在 pm_overview 与页面里都能查看' },
      },
      required: ['todo'],
    },
    output: toolOutput(),
    async execute(args) {
      const projectFilter = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : undefined
      const result = await store.mutate((state) => {
        const match = locateTodo(state, projectFilter, args.todo)
        const children = childTodosOf(match.project, match.todo.id)
        const openChildren = children.filter((child) => child.status === TODO_OPEN)
        if (match.todo.status === TODO_DONE && openChildren.length === 0) {
          return { already: true, project: match.project, todo: match.todo, completedChildren: 0 }
        }
        const stamp = nowIso()
        match.todo.status = TODO_DONE
        match.todo.completedAt = match.todo.completedAt || stamp
        if (typeof args.result === 'string' && args.result.trim() !== '') match.todo.result = args.result
        for (const child of openChildren) {
          child.status = TODO_DONE
          child.completedAt = child.completedAt || stamp
        }
        return { already: false, project: match.project, todo: match.todo, completedChildren: openChildren.length }
      })
      const { already, project, todo, completedChildren } = result.outcome
      if (already) return { message: `待办「${todo.title}」（${project.name}）之前已标记完成。` }
      const childrenNote = completedChildren > 0 ? `，同时完成 ${completedChildren} 条子需求` : ''
      return { message: `已完成：项目「${project.name}」的待办「${todo.title}」${childrenNote}。` }
    },
  })
}

/** Host 插件入口。 */
export function apply(ctx) {
  const store = new ProjectStore(DATA_FILE)
  registerTools(ctx, store)

  // 浏览器读写接口：走 Connection 的鉴权 Fetch 路由，仅 owner 会话可访问。
  ctx.inject(['connection'], (connectionCtx) => {
    connectionCtx.effect(
      () =>
        connectionCtx.connection.fetch.register({
          path: '/api/project-manager/state',
          methods: ['POST'],
          requestBody: 'buffered',
          async fetch(request) {
            let body
            try {
              body = await request.json()
            } catch {
              return jsonResponse(fail('请求体不是合法 JSON'), 400)
            }
            const result = await applyAction(store, body)
            return jsonResponse(result)
          },
        }),
      'project-manager: state route',
    )
  })
}
