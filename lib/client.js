window.__ModuleLoader__.load({
	id: "dsh-plugin-project-manager",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const h = React.createElement;

		/** 侧栏清单与 main 面板共用同一个 id：点击侧栏行会选中同名 main 面板。 */
		const PANEL_ID = "project-manager";
		const API_PATH = "/api/project-manager/state";
		const SELECTED_KEY = "dsh.project-manager.selected";
		const SORT_KEY = "dsh.project-manager.sort";
		/** 卡片每行显示的数量（"auto" 表示自适应）。 */
		const COLS_KEY = "dsh.project-manager.columns";
		const COLUMN_MODES = [
			{ id: "auto", label: "自动" },
			{ id: "2", label: "2" },
			{ id: "3", label: "3" },
			{ id: "4", label: "4" },
			{ id: "5", label: "5" },
		];
		const DONE_OPEN_KEY = "dsh.project-manager.doneOpen";
		const CSS_ID = "dsh-plugin-project-manager/ProjectManager.css";

		const PRIORITIES = [
			{ id: "high", label: "高", color: "#e03131" },
			{ id: "medium", label: "中", color: "#f59f00" },
			{ id: "low", label: "低", color: "#2f9e44" },
		];
		const PRIORITY_BY_ID = { high: PRIORITIES[0], medium: PRIORITIES[1], low: PRIORITIES[2] };
		const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
		/**
		 * 排列优先级（固定规则）：未完成 → 已完成，同状态内 高 → 中 → 低。
		 * 「排序」只决定同状态、同优先级内部再按什么排。
		 */
		const SORT_MODES = [
			{ id: "priority", label: "优先级", hint: "未完成优先，同状态内 高 → 中 → 低" },
			{ id: "deadline", label: "截止日期", hint: "未完成优先，同状态内按截止日期" },
		];

		const css = `
.pm-page{box-sizing:border-box;height:100%;min-height:0;display:flex;flex-direction:column;gap:16px;padding:28px clamp(18px,4vw,48px) 36px;overflow:auto;color:var(--dsw-alias-label-primary,#1f2329);background:var(--dsw-alias-bg-base,transparent);font-size:13px}
.pm-head{flex:none;width:100%;max-width:1120px;margin:0 auto;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.pm-head-main{min-width:0}
.pm-title{margin:0;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:.01em}
.pm-sub{margin:6px 0 0;display:flex;align-items:center;gap:14px;flex-wrap:wrap;color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:12.5px;line-height:18px}
.pm-sub b{color:var(--dsw-alias-label-secondary,#5c626b);font-weight:600;margin-right:2px}
.pm-sub-danger b{color:var(--dsw-alias-state-error-primary,#d03050)}
.pm-sub-path{color:var(--dsw-alias-label-dimmed,#a8adb6)}
.pm-sub-path code{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11.5px;padding:1px 5px;border-radius:4px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.04))}
.pm-head-actions{display:flex;gap:8px;align-items:center}
.pm-btn{box-sizing:border-box;height:32px;padding:0 13px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-primary,#1f2329);font-size:12.5px;font-weight:500;line-height:30px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:6px;font-family:inherit;transition:background .12s ease,filter .12s ease,opacity .12s ease}
.pm-btn:disabled{opacity:.45;cursor:default}
.pm-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
.pm-btn-primary{background:var(--dsw-alias-brand-primary,#4d6bfe);color:var(--dsw-alias-label-primary-foreground,#fff);border-color:transparent}
@media (hover:hover){.pm-btn-primary:not(:disabled):hover{filter:brightness(1.06)}}
.pm-btn-ghost{border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-bg-layer-1,#fff)}
@media (hover:hover){.pm-btn-ghost:not(:disabled):hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}}
.pm-btn-danger-ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f99)}
@media (hover:hover){.pm-btn-danger-ghost:not(:disabled):hover{color:var(--dsw-alias-label-error,#d03050);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(208,48,80,.08))}}
.pm-btn-sm{height:28px;padding:0 10px;font-size:12px;line-height:26px}
.pm-error{flex:none;width:100%;max-width:1120px;margin:0 auto;box-sizing:border-box;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:9px 12px;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#d03050) 32%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d03050) 9%,transparent);color:var(--dsw-alias-label-error,#b32641);font-size:12.5px;line-height:18px;word-break:break-word}
.pm-error-close{border:0;background:transparent;color:inherit;font-size:16px;line-height:16px;cursor:pointer;padding:0 2px;flex:none}
.pm-empty{flex:1;min-height:180px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border:1px dashed var(--dsw-alias-border-l2,rgba(0,0,0,.14));border-radius:var(--dsw-radius-lg,14px);color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:13px;text-align:center;padding:28px}
.pm-empty-inline{min-height:120px;border:0;font-size:12.5px;padding:20px}
.pm-loading{border:0;min-height:240px}
.pm-card{background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));border-radius:var(--dsw-radius-lg,14px)}
.pm-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px 0}
.pm-card-title-wrap{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.pm-card-title{margin:0;font-size:13.5px;font-weight:600;line-height:1.4}
.pm-card-sub{color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11.5px;line-height:18px}
.pm-legend{display:flex;align-items:center;gap:10px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8f99)}
.pm-legend-item{display:inline-flex;align-items:center;gap:4px}
.pm-legend-dot{width:8px;height:8px;border-radius:3px;display:inline-block}
.pm-gantt-card{width:100%;max-width:1120px;margin:0 auto;flex:none;padding-bottom:12px}
.pm-gantt-scroll{overflow-x:auto;padding:8px 16px 0}
.pm-gantt{display:grid;column-gap:2px;row-gap:5px;align-items:stretch;min-width:max-content}
.pm-gantt-corner{font-size:10.5px;color:var(--dsw-alias-label-dimmed,#a8adb6);display:flex;align-items:flex-end;padding-bottom:2px}
.pm-gantt-weekhead{display:flex;flex-direction:column;align-items:center;gap:1px;min-width:32px;padding:2px 0 3px;border-radius:5px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));color:var(--dsw-alias-label-tertiary,#8a8f99)}
.pm-gantt-weekhead.pm-gantt-now{color:var(--dsw-alias-brand-primary,#4d6bfe);border-bottom-color:var(--dsw-alias-brand-primary,#4d6bfe);background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 7%,transparent)}
.pm-gantt-week-label{font-size:10.5px;font-weight:600;line-height:14px;white-space:nowrap}
.pm-gantt-week-date{font-size:9px;line-height:12px;color:var(--dsw-alias-label-dimmed,#a8adb6);white-space:nowrap}
.pm-gantt-now .pm-gantt-week-date{color:inherit;opacity:.75}
.pm-gantt-name{display:flex;align-items:center;gap:7px;min-width:0;padding:3px 8px 3px 2px}
.pm-gantt-name-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary,#1f2329)}
.pm-gantt-cell{position:relative;height:26px;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:10.5px;line-height:1;color:var(--dsw-alias-label-secondary,#5c626b);font-variant-numeric:tabular-nums}
.pm-gantt-span{background:var(--dsw-alias-fill-l1,rgba(0,0,0,.035))}
.pm-gantt-filled{font-weight:600}
.pm-gantt-pri-high{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e03131) 16%,transparent);color:var(--dsw-alias-state-error-primary,#c92a2a)}
.pm-gantt-pri-medium{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59f00) 18%,transparent);color:var(--dsw-alias-state-warn-label,#9a6700)}
.pm-gantt-pri-low{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e44) 15%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f47)}
.pm-gantt-done{opacity:.62}
.pm-gantt-overdue{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-error-primary,#e03131) 52%,transparent)}
.pm-gantt-now-col{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 4%,transparent)}
.pm-gantt-note{padding:8px 16px 0;color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11.5px}
.pm-layout{width:100%;max-width:1120px;margin:0 auto;display:grid;grid-template-columns:252px minmax(0,1fr);gap:16px;align-items:start;flex:1;min-height:0}
@media (max-width:820px){.pm-layout{grid-template-columns:minmax(0,1fr)}}
.pm-projects{display:flex;flex-direction:column;gap:6px;padding:12px 10px;position:sticky;top:0}
.pm-projects-title{padding:2px 8px 4px;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8f99)}
.pm-project-list{display:flex;flex-direction:column;gap:1px}
.pm-project-row{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:5px 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:12.5px;text-align:left;cursor:pointer}
.pm-project-row:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
@media (hover:hover){.pm-project-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.045))}}
.pm-project-row-active{background:var(--dsw-alias-interactive-bg-active,rgba(77,107,254,.1))}
@media (hover:hover){.pm-project-row-active:hover{background:var(--dsw-alias-interactive-bg-active,rgba(77,107,254,.12))}}
.pm-dot{width:8px;height:8px;border-radius:50%;flex:none}
.pm-project-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.pm-project-badge{flex:none;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:var(--dsw-alias-fill-l2,rgba(0,0,0,.06));color:var(--dsw-alias-label-secondary,#5c626b);font-size:10.5px;line-height:18px;text-align:center;font-variant-numeric:tabular-nums}
.pm-project-badge-danger{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d03050) 13%,transparent);color:var(--dsw-alias-state-error-primary,#d03050);font-weight:600}
.pm-project-badge-empty{color:var(--dsw-alias-label-dimmed,#a8adb6);background:transparent}
.pm-inline-form{display:flex;gap:6px;padding:4px 2px 8px;flex-wrap:wrap}
.pm-input{box-sizing:border-box;height:32px;min-width:0;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.14));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:12.5px;outline:none}
.pm-input::placeholder{color:var(--dsw-alias-label-dimmed,#a8adb6)}
.pm-input:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 22%,transparent)}
.pm-inline-form .pm-input{flex:1 1 100%}
.pm-main{display:flex;flex-direction:column;gap:12px;padding:16px 18px 22px;min-width:0}
.pm-main-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.pm-main-title-wrap{display:flex;align-items:center;gap:9px;min-width:0}
.pm-main-title{margin:0;font-size:16.5px;font-weight:600;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-main-count{color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11.5px;white-space:nowrap}
.pm-main-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.pm-sort{display:flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.035))}
.pm-sort-label{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8f99);padding:0 5px 0 3px;white-space:nowrap}
.pm-sort-hint{padding:0 5px 0 3px;color:var(--dsw-alias-label-dimmed,#a8adb6);font-size:10.5px;white-space:nowrap}
.pm-sort-btn{height:24px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f99);font-family:inherit;font-size:11.5px;line-height:24px;cursor:pointer;white-space:nowrap}
.pm-sort-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
@media (hover:hover){.pm-sort-btn:hover{color:var(--dsw-alias-label-secondary,#5c626b)}}
.pm-sort-btn-active{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);box-shadow:0 1px 2px rgba(0,0,0,.08);font-weight:500}
.pm-weeks{display:flex;gap:6px;flex-wrap:wrap;align-items:stretch}
.pm-week-chip{box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:62px;padding:4px 9px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.09));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#5c626b);font-family:inherit;cursor:pointer;position:relative}
.pm-week-chip:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
@media (hover:hover){.pm-week-chip:hover{border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.16))}}
.pm-week-chip-active{border-color:var(--dsw-alias-brand-primary,#4d6bfe);background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 8%,var(--dsw-alias-bg-layer-1,#fff))}
.pm-week-chip-current{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 42%,var(--dsw-alias-border-l1,rgba(0,0,0,.09)))}
.pm-week-chip-empty{opacity:.55;border-style:dashed}
.pm-week-chip-title{font-size:11.5px;font-weight:600;line-height:15px;color:var(--dsw-alias-label-primary,#1f2329);font-variant-numeric:tabular-nums}
.pm-week-chip-meta{font-size:10px;line-height:14px;color:var(--dsw-alias-label-tertiary,#8a8f99);font-variant-numeric:tabular-nums}
.pm-week-chip-dot{position:absolute;top:5px;right:6px;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-error-primary,#e03131)}
.pm-week-chip-all{justify-content:center;align-items:center}
.pm-filter-note{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.035));color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11.5px}
.pm-filter-clear{margin-left:auto;border:0;background:transparent;color:var(--dsw-alias-link,#4d6bfe);font-family:inherit;font-size:11.5px;cursor:pointer;padding:2px 4px;border-radius:4px}
.pm-filter-clear:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
.pm-form{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#fafbfc)}
.pm-form-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.pm-todo-title-input{flex:1 1 240px}
.pm-todo-date-input{flex:0 0 auto;width:140px;font-variant-numeric:tabular-nums}
.pm-form-options{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pm-form-label{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8f99);white-space:nowrap}
.pm-pri-group{display:flex;gap:3px;padding:2px;border-radius:7px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.035))}
.pm-pri-option{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f99);font-family:inherit;font-size:11.5px;line-height:22px;cursor:pointer;white-space:nowrap}
.pm-pri-option-dot{width:7px;height:7px;border-radius:50%;display:inline-block;background:var(--pri-color,#999)}
.pm-pri-option-active{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);border-color:color-mix(in srgb,var(--pri-color,#999) 45%,transparent);box-shadow:0 1px 2px rgba(0,0,0,.06);font-weight:500}
.pm-parent-hint{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8f99)}
.pm-parent-hint b{color:var(--dsw-alias-label-secondary,#5c626b);font-weight:500;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-parent-clear{border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:13px;line-height:13px;cursor:pointer;padding:0 2px}
.pm-parent-clear:hover{color:var(--dsw-alias-label-error,#d03050)}
.pm-select{height:30px;max-width:260px;font-size:12px;padding:0 8px;background:var(--dsw-alias-bg-layer-1,#fff)}
.pm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(278px,1fr));gap:10px;align-items:start}
.pm-cards .pm-edit-wrap{grid-column:1/-1}
.pm-done-section{display:flex;flex-direction:column;gap:10px;margin-top:2px}
.pm-divider{display:flex;align-items:center;gap:10px;margin:2px 0}
.pm-divider-line{flex:1;height:0;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.13))}
.pm-done-head{flex:none;display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 11px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.13));border-radius:13px;background:var(--dsw-alias-bg-layer-2,#fafbfc);color:var(--dsw-alias-label-tertiary,#8a8f99);font-family:inherit;font-size:11.5px;line-height:24px;cursor:pointer;white-space:nowrap}
@media (hover:hover){.pm-done-head:hover{border-color:var(--dsw-alias-border-l3,rgba(0,0,0,.2));color:var(--dsw-alias-label-secondary,#5c626b)}}
.pm-done-head:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
.pm-done-head b{font-weight:600;color:var(--dsw-alias-label-secondary,#5c626b);font-variant-numeric:tabular-nums}
.pm-task-card{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:11px 12px 9px;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.09));border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);transition:border-color .12s ease,box-shadow .12s ease,background .12s ease}
@media (hover:hover){.pm-task-card:hover{border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.18));box-shadow:0 2px 10px rgba(0,0,0,.06)}}
.pm-task-card-done{background:var(--dsw-alias-bg-layer-2,#fafbfc)}
.pm-task-card-muted{opacity:.6}
.pm-task-card-selected{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 55%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 28%,transparent)}
.pm-task-card-top{display:flex;align-items:flex-start;gap:7px}
.pm-check{display:flex;align-items:center;justify-content:center;padding-top:2px;flex:none;cursor:pointer}
.pm-check input{width:15px;height:15px;margin:0;accent-color:var(--dsw-alias-brand-primary,#4d6bfe);cursor:pointer}
.pm-task-card-title{flex:1;min-width:0;font-size:13px;line-height:19px;font-weight:500;color:var(--dsw-alias-label-primary,#1f2329);word-break:break-word;cursor:text}
.pm-task-card-done .pm-task-card-title{color:var(--dsw-alias-label-tertiary,#8a8f99);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--dsw-alias-label-tertiary,#8a8f99) 60%,transparent)}
.pm-child-count{font-size:10px;line-height:15px;padding:0 5px;border-radius:7px;background:var(--dsw-alias-fill-l2,rgba(0,0,0,.055));color:var(--dsw-alias-label-tertiary,#8a8f99);white-space:nowrap;font-variant-numeric:tabular-nums}
.pm-task-card-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pm-task-card-note{color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11px;line-height:16px;word-break:break-word;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pm-task-card-children{display:flex;flex-direction:column;gap:1px;margin:3px 0 1px;padding-top:5px;border-top:1px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.12))}
.pm-sub-item{display:flex;align-items:flex-start;gap:6px;padding:4px 5px;border-radius:7px}
@media (hover:hover){.pm-sub-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04))}}
.pm-sub-item-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pm-sub-item-title{font-size:12px;line-height:17px;color:var(--dsw-alias-label-primary,#1f2329);word-break:break-word;cursor:text}
.pm-sub-item-done .pm-sub-item-title{color:var(--dsw-alias-label-tertiary,#8a8f99);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--dsw-alias-label-tertiary,#8a8f99) 60%,transparent)}
.pm-sub-item-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pm-sub-date{font-size:10.5px;line-height:15px;color:var(--dsw-alias-label-tertiary,#8a8f99);font-variant-numeric:tabular-nums}
.pm-sub-date-danger{color:var(--dsw-alias-state-error-primary,#d03050);font-weight:600}
.pm-task-card-more{align-self:flex-start;height:22px;padding:0 6px;margin-left:22px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-link,#4d6bfe);font-family:inherit;font-size:10.5px;line-height:22px;cursor:pointer}
@media (hover:hover){.pm-task-card-more:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}}
.pm-task-card-foot{display:flex;align-items:center;gap:3px;margin-top:2px;padding-top:3px}
.pm-card-act{height:22px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-dimmed,#a8adb6);font-family:inherit;font-size:10.5px;line-height:20px;cursor:pointer;white-space:nowrap}
@media (hover:hover){.pm-card-act:not(:disabled):hover{color:var(--dsw-alias-label-secondary,#5c626b);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}}
.pm-card-act:disabled{opacity:.45;cursor:default}
.pm-card-act:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
.pm-card-act-on{color:var(--dsw-alias-brand-primary,#4d6bfe);background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 10%,transparent)}
.pm-card-act-danger{margin-left:auto}
@media (hover:hover){.pm-card-act-danger:not(:disabled):hover{color:var(--dsw-alias-label-error,#d03050);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(208,48,80,.08))}}
.pm-chip{display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:9px;font-size:10.5px;line-height:18px;white-space:nowrap;background:var(--dsw-alias-fill-l2,rgba(0,0,0,.055));color:var(--dsw-alias-label-secondary,#5c626b);font-variant-numeric:tabular-nums}
.pm-chip-muted{background:transparent;color:var(--dsw-alias-label-dimmed,#a8adb6)}
.pm-chip-warn{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d9820b) 13%,transparent);color:var(--dsw-alias-state-warn-label,#a86200);font-weight:500}
.pm-chip-danger{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d03050) 12%,transparent);color:var(--dsw-alias-state-error-primary,#d03050);font-weight:600}
.pm-chip-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#1f9d55) 12%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f47)}
.pm-pri-wrap{position:relative;display:inline-flex;flex:none}
.pm-pri-badge{flex:none;width:20px;height:20px;margin-top:1px;border-radius:6px;border:1px solid transparent;font-family:inherit;font-size:10.5px;font-weight:600;line-height:18px;text-align:center;padding:0;cursor:pointer}
.pm-pri-badge:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
.pm-pri-badge:disabled{cursor:default;opacity:.6}
.pm-pri-high{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e03131) 13%,transparent);color:var(--dsw-alias-state-error-primary,#c92a2a);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#e03131) 32%,transparent)}
.pm-pri-medium{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59f00) 16%,transparent);color:var(--dsw-alias-state-warn-label,#9a6700);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59f00) 36%,transparent)}
.pm-pri-low{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e44) 13%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f47);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e44) 32%,transparent)}
.pm-pri-menu{position:fixed;z-index:1200;min-width:118px;padding:4px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.14));background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 10px 28px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:1px}
.pm-pri-menu-item{display:flex;align-items:center;gap:7px;height:28px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:12px;line-height:28px;cursor:pointer;text-align:left}
@media (hover:hover){.pm-pri-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}}
.pm-pri-menu-item:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55))}
.pm-pri-menu-item-active{background:color-mix(in srgb,var(--pri-color,#999) 12%,transparent);font-weight:600}
.pm-pri-menu-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--pri-color,#999)}
.pm-pri-menu-check{margin-left:auto;font-size:11px;line-height:1;color:var(--pri-color,#999)}
.pm-icon-btn{flex:none;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-dimmed,#a8adb6);font-size:16px;line-height:24px;padding:0;cursor:pointer;opacity:0;transition:opacity .12s ease,color .12s ease,background .12s ease}
.pm-todo:hover .pm-icon-btn,.pm-sub-item:hover .pm-icon-btn,.pm-icon-btn:focus-visible{opacity:1}
.pm-icon-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,rgba(77,107,254,.55));opacity:1}
@media (hover:hover){.pm-icon-btn:hover{color:var(--dsw-alias-label-error,#d03050);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(208,48,80,.08))}}
.pm-icon-btn:disabled{opacity:0;cursor:default}
.pm-icon-tight{width:20px;height:20px;font-size:13px;line-height:20px;opacity:.4}
.pm-edit-icon{font-size:12px}
.pm-edit-wrap{display:flex;flex-direction:column;gap:8px;padding:10px 12px;margin:2px 0;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 45%,transparent);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 4%,var(--dsw-alias-bg-layer-1,#fff))}
.pm-edit-wrap.pm-edit-child{margin-left:34px}
.pm-edit-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.pm-edit-title{flex:1 1 260px}
.pm-edit-date{flex:0 0 auto;width:140px;font-variant-numeric:tabular-nums}
.pm-edit-note{flex:1 1 100%}
.pm-edit-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pm-edit-hint{color:var(--dsw-alias-label-tertiary,#8a8f99);font-size:11px;line-height:16px}
.pm-edit-field{display:flex;flex-direction:column;gap:3px;flex:1 1 240px;min-width:0}
.pm-textarea{box-sizing:border-box;height:auto;min-height:56px;width:100%;padding:7px 10px;line-height:1.55;resize:vertical;font-family:inherit}
.pm-bulk{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary,#4d6bfe) 6%,transparent);color:var(--dsw-alias-label-secondary,#5c626b);font-size:11.5px}
.pm-bulk-count{font-weight:600;color:var(--dsw-alias-label-primary,#1f2329)}
.pm-bulk-pri{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border:1px solid color-mix(in srgb,var(--pri-color,#999) 40%,transparent);border-radius:6px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:11.5px;line-height:22px;cursor:pointer}
.pm-bulk-pri:disabled{opacity:.5;cursor:default}
@media (hover:hover){.pm-bulk-pri:not(:disabled):hover{background:color-mix(in srgb,var(--pri-color,#999) 13%,var(--dsw-alias-bg-layer-1,#fff))}}
.pm-bulk-spacer{margin-left:auto}
.pm-todo-result{margin-top:1px;display:flex;gap:6px;align-items:flex-start;padding:5px 8px;border-radius:7px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.035));color:var(--dsw-alias-label-secondary,#5c626b);font-size:11.5px;line-height:17px}
.pm-todo-result-label{flex:none;padding:0 5px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#1f9d55) 14%,transparent);color:var(--dsw-alias-state-success-primary,#1a7f47);font-size:10.5px;line-height:17px;font-weight:600}
.pm-todo-result-text{flex:1;min-width:0;white-space:pre-wrap;word-break:break-word;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pm-todo-result-open .pm-todo-result-text{display:block;overflow:visible}
.pm-result-toggle{flex:none;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-link,#4d6bfe);font-family:inherit;font-size:10.5px;line-height:17px;padding:0 3px;cursor:pointer}
.pm-result-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
`;

		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css=' + JSON.stringify(CSS_ID) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-plugin-project-manager";
			tag.dataset.pluginCss = CSS_ID;
			tag.textContent = css;
			document.head.appendChild(tag);
		}

		/* ------------------------------ 日期与周 ------------------------------ */

		function pad2(value) {
			return value < 10 ? "0" + String(value) : String(value);
		}

		function todayKey() {
			const now = new Date();
			return String(now.getFullYear()) + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
		}

		function parseDateKey(key) {
			const parts = String(key).split("-").map(Number);
			return new Date(parts[0], parts[1] - 1, parts[2]);
		}

		function formatDateKey(date) {
			return String(date.getFullYear()) + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
		}

		function startOfWeek(date) {
			const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
			copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
			return copy;
		}

		function addDays(date, days) {
			const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
			copy.setDate(copy.getDate() + days);
			return copy;
		}

		function dayDiff(from, to) {
			const parse = (value) => {
				const parts = String(value).split("-").map(Number);
				return Date.UTC(parts[0], parts[1] - 1, parts[2]);
			};
			return Math.round((parse(to) - parse(from)) / 86400000);
		}

		/** ISO 周信息（key 形如 2026-W45）。 */
		function weekInfo(dateKey) {
			const date = parseDateKey(dateKey);
			const start = startOfWeek(date);
			const thursday = addDays(start, 3);
			const isoYear = thursday.getFullYear();
			const yearStart = new Date(isoYear, 0, 1);
			const week = Math.floor((thursday.getTime() - yearStart.getTime()) / 86400000 / 7) + 1;
			const end = addDays(start, 6);
			return {
				key: String(isoYear) + "-W" + pad2(week),
				label: "W" + String(week),
				startKey: formatDateKey(start),
				endKey: formatDateKey(end),
				rangeLabel: pad2(start.getMonth() + 1) + "/" + pad2(start.getDate()) + "–" + pad2(end.getMonth() + 1) + "/" + pad2(end.getDate()),
			};
		}

		function weekKeyOf(dateKey) {
			return weekInfo(dateKey).key;
		}

		function enumerateWeeks(fromDateKey, toDateKey, limit) {
			const weeks = [];
			let cursor = startOfWeek(parseDateKey(fromDateKey));
			const end = startOfWeek(parseDateKey(toDateKey));
			const max = typeof limit === "number" ? limit : 60;
			while (cursor.getTime() <= end.getTime() && weeks.length < max) {
				weeks.push(weekInfo(formatDateKey(cursor)));
				cursor = addDays(cursor, 7);
			}
			return weeks;
		}

		/* ------------------------------ 优先级 / 排序 ------------------------------ */

		function priorityOf(todo) {
			return PRIORITY_BY_ID[todo && todo.priority] || PRIORITY_BY_ID.medium;
		}

		function compareDeadline(a, b) {
			const left = a.deadline || "9999-12-31";
			const right = b.deadline || "9999-12-31";
			return left.localeCompare(right);
		}

		function comparePriority(a, b) {
			return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
		}

		function compareTitle(a, b) {
			return String(a.title || "").localeCompare(String(b.title || ""), "zh-Hans-CN");
		}

		/**
		 * 固定排序规则：先按状态（未完成在前），再按「排序」模式决定的次序。
		 * 优先级模式下：高 → 中 → 低 → 截止日期 → 标题。
		 */
		function sortTodos(list, mode) {
			const items = [...list];
			items.sort((a, b) => {
				const byStatus = (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0);
				if (byStatus !== 0) return byStatus;
				if (mode === "deadline") return compareDeadline(a, b) || comparePriority(a, b) || compareTitle(a, b);
				return comparePriority(a, b) || compareDeadline(a, b) || compareTitle(a, b);
			});
			return items;
		}

		function buildTodoTree(todos) {
			const byId = new Map(todos.map((todo) => [todo.id, todo]));
			const childrenByParent = new Map();
			const roots = [];
			for (const todo of todos) {
				const parent = todo.parentId ? byId.get(todo.parentId) : undefined;
				if (parent && parent.id !== todo.id) {
					const children = childrenByParent.get(parent.id) || [];
					children.push(todo);
					childrenByParent.set(parent.id, children);
				} else {
					roots.push(todo);
				}
			}
			return { roots, childrenByParent };
		}

		/* ------------------------------ 存储 / 网络 ------------------------------ */

		function loadSelectedId() {
			try {
				return window.localStorage.getItem(SELECTED_KEY);
			} catch {
				return null;
			}
		}

		function rememberSelectedId(id) {
			try {
				if (id) window.localStorage.setItem(SELECTED_KEY, id);
				else window.localStorage.removeItem(SELECTED_KEY);
			} catch {
				/* 忽略隐私模式下的 localStorage 异常 */
			}
		}

		function loadSortMode() {
			try {
				const stored = window.localStorage.getItem(SORT_KEY);
				if (stored === "priority" || stored === "deadline") return stored;
			} catch {
				/* 忽略 */
			}
			return "priority";
		}

		function rememberSortMode(mode) {
			try {
				window.localStorage.setItem(SORT_KEY, mode);
			} catch {
				/* 忽略 */
			}
		}

		/** 卡片每行数量（"auto" 或 2–5）。 */
		function loadColumnMode() {
			try {
				const stored = window.localStorage.getItem(COLS_KEY);
				if (stored === "auto" || stored === "2" || stored === "3" || stored === "4" || stored === "5") return stored;
			} catch {
				/* 忽略 */
			}
			return "auto";
		}

		function rememberColumnMode(mode) {
			try {
				window.localStorage.setItem(COLS_KEY, mode);
			} catch {
				/* 忽略 */
			}
		}

		/** 「已完成」分组是否展开（默认收起，保持列表简洁）。 */
		function loadDoneOpen() {
			try {
				return window.localStorage.getItem(DONE_OPEN_KEY) === "1";
			} catch {
				return false;
			}
		}

		function rememberDoneOpen(open) {
			try {
				window.localStorage.setItem(DONE_OPEN_KEY, open ? "1" : "0");
			} catch {
				/* 忽略 */
			}
		}

		function errorText(error) {
			if (error && typeof error.message === "string" && error.message !== "") return error.message;
			return "操作失败，请稍后重试";
		}

		/** 调用 Host 侧精确 Fetch 路由；浏览器会话 Cookie 由同源请求自动携带。 */
		async function callApi(payload) {
			let response;
			try {
				response = await fetch(API_PATH, {
					method: "POST",
					headers: { "content-type": "application/json" },
					credentials: "same-origin",
					body: JSON.stringify(payload),
				});
			} catch (error) {
				throw new Error("无法连接 DSH 主机：" + errorText(error));
			}
			let body = null;
			try {
				body = await response.json();
			} catch {
				body = null;
			}
			if (!response.ok || body === null) {
				throw new Error("接口请求失败（HTTP " + String(response.status) + "）");
			}
			if (body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "操作失败");
			return body;
		}

		/* ------------------------------ 展示组件 ------------------------------ */

		/** 侧栏图标：勾选清单。currentColor 跟随侧栏选中态。 */
		function ProjectManagerIcon(props) {
			const size = props && typeof props.size === "number" ? props.size : 16;
			return h(
				"svg",
				{
					width: size,
					height: size,
					viewBox: "0 0 16 16",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 1.4,
					strokeLinecap: "round",
					strokeLinejoin: "round",
					"aria-hidden": "true",
					focusable: "false",
				},
				h("rect", { x: 2.25, y: 2.25, width: 11.5, height: 11.5, rx: 2.6 }),
				h("path", { d: "M5.35 8.15l1.7 1.7 3.6-3.75" }),
			);
		}

		/** 优先级角标：点击弹出「高 / 中 / 低」菜单，直接点选。 */
		function PriorityPicker(props) {
			const todo = props.todo;
			const priority = priorityOf(todo);
			const [open, setOpen] = React.useState(false);
			const [position, setPosition] = React.useState(null);
			const wrapRef = React.useRef(null);

			React.useEffect(() => {
				if (!open || typeof document === "undefined") return undefined;
				const close = () => setOpen(false);
				const onPointerDown = (event) => {
					if (wrapRef.current && typeof wrapRef.current.contains === "function" && wrapRef.current.contains(event.target)) return;
					close();
				};
				const onKeyDown = (event) => {
					if (event.key === "Escape") close();
				};
				document.addEventListener("mousedown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown, true);
				if (typeof window !== "undefined") window.addEventListener("scroll", close, true);
				return () => {
					document.removeEventListener("mousedown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown, true);
					if (typeof window !== "undefined") window.removeEventListener("scroll", close, true);
				};
			}, [open]);

			const toggleMenu = (event) => {
				if (open) {
					setOpen(false);
					return;
				}
				const rect = event && event.currentTarget && typeof event.currentTarget.getBoundingClientRect === "function" ? event.currentTarget.getBoundingClientRect() : null;
				const width = 124;
				const viewport = typeof window !== "undefined" && typeof window.innerWidth === "number" ? window.innerWidth : 1280;
				const left = rect ? Math.min(rect.left, Math.max(8, viewport - width - 8)) : 8;
				setPosition({ top: rect ? Math.round(rect.bottom + 6) : 40, left: Math.round(left) });
				setOpen(true);
			};

			const pick = (id) => {
				setOpen(false);
				if (id !== priority.id) props.onPick(id);
			};

			const menu =
				open && position !== null
					? h(
							"div",
							{
								className: "pm-pri-menu",
								style: { top: String(position.top) + "px", left: String(position.left) + "px" },
								role: "menu",
								"aria-label": "设置优先级",
							},
							PRIORITIES.map((item) =>
								h(
									"button",
									{
										key: item.id,
										type: "button",
										role: "menuitemradio",
										className: "pm-pri-menu-item" + (item.id === priority.id ? " pm-pri-menu-item-active" : ""),
										style: { "--pri-color": item.color },
										onClick: () => pick(item.id),
										"aria-checked": item.id === priority.id ? "true" : "false",
									},
									h("span", { className: "pm-pri-menu-dot", "aria-hidden": "true" }),
									item.label,
									item.id === priority.id ? h("span", { className: "pm-pri-menu-check", "aria-hidden": "true" }, "✓") : null,
								),
							),
						)
					: null;

			return h(
				"span",
				{ className: "pm-pri-wrap", ref: wrapRef },
				h(
					"button",
					{
						type: "button",
						className: "pm-pri-badge pm-pri-" + priority.id,
						onClick: toggleMenu,
						disabled: props.disabled,
						title: "优先级：" + priority.label + "（点击选择 高 / 中 / 低）",
						"aria-label": "优先级" + priority.label + "，点击选择",
						"aria-haspopup": "menu",
						"aria-expanded": open ? "true" : "false",
					},
					priority.label,
				),
				menu,
			);
		}

		/** 卡片内的子需求行：紧凑预览，可勾选、编辑、调整优先级。 */
		function SubItem(props) {
			const todo = props.todo;
			const done = todo.status === "done";
			let dateNode = null;
			if (todo.deadline) {
				const overdue = !done && todo.deadline < props.today;
				dateNode = h("span", { className: "pm-sub-date" + (overdue ? " pm-sub-date-danger" : "") }, (overdue ? "逾期 · " : "") + todo.deadline);
			}
			return h(
				"div",
				{ className: "pm-sub-item" + (done ? " pm-sub-item-done" : ""), "data-todo-id": todo.id },
				h(
					"label",
					{ className: "pm-check" },
					h("input", { type: "checkbox", checked: done, disabled: props.busy, onChange: props.onToggle, "aria-label": done ? "标记子需求为未完成" : "标记子需求为已完成" }),
				),
				h(
					"div",
					{ className: "pm-sub-item-body" },
					h("div", { className: "pm-sub-item-title", onClick: props.onEdit, title: "点击编辑子需求" }, todo.title),
					h(
						"div",
						{ className: "pm-sub-item-meta" },
						dateNode,
						todo.note ? h("span", { className: "pm-sub-date", title: todo.note }, todo.note) : null,
					),
				),
				h(PriorityPicker, { todo, disabled: props.busy, onPick: props.onPickPriority }),
				h("button", { type: "button", className: "pm-icon-btn pm-icon-tight", onClick: props.onDelete, disabled: props.busy, title: "删除子需求", "aria-label": "删除子需求" }, "×"),
			);
		}

		/** 任务卡片：一条需求一张卡，含优先级、截止状态、子需求预览与结果。 */
		function TodoCard(props) {
			const todo = props.todo;
			const done = todo.status === "done";
			const today = props.today;
			const [resultOpen, setResultOpen] = React.useState(false);
			const result = typeof todo.result === "string" ? todo.result : "";
			const childItems = props.childTodos || [];
			const doneChildren = childItems.filter((child) => child.status === "done").length;
			const expanded = props.expanded !== false;
			const limit = 4;
			const shownChildren = expanded ? childItems : childItems.slice(0, limit);
			let chip;
			if (done) {
				chip = h("span", { className: "pm-chip pm-chip-done" }, "已完成");
			} else if (todo.deadline && todo.deadline < today) {
				chip = h("span", { className: "pm-chip pm-chip-danger" }, "逾期 " + String(dayDiff(todo.deadline, today)) + " 天 · " + todo.deadline);
			} else if (todo.deadline === today) {
				chip = h("span", { className: "pm-chip pm-chip-warn" }, "今天截止");
			} else if (todo.deadline) {
				const days = dayDiff(today, todo.deadline);
				chip = h("span", { className: days <= 3 ? "pm-chip pm-chip-warn" : "pm-chip" }, days <= 3 ? String(days) + " 天后截止 · " + todo.deadline : "截止 " + todo.deadline);
			} else {
				chip = h("span", { className: "pm-chip pm-chip-muted" }, "无截止日期");
			}
			return h(
				"article",
				{
					className:
						"pm-task-card" +
						(done ? " pm-task-card-done" : "") +
						(props.muted ? " pm-task-card-muted" : "") +
						(props.selected ? " pm-task-card-selected" : ""),
					"data-todo-id": todo.id,
				},
				h(
					"div",
					{ className: "pm-task-card-top" },
					h(
						"label",
						{ className: "pm-check" },
						h("input", { type: "checkbox", checked: done, disabled: props.busy, onChange: props.onToggle, "aria-label": done ? "标记为未完成" : "标记为已完成" }),
					),
					h("div", { className: "pm-task-card-title", onClick: props.onEdit, title: "点击编辑（可填写结果）" }, todo.title),
					h(PriorityPicker, { todo, disabled: props.busy, onPick: props.onPickPriority }),
				),
				h(
					"div",
					{ className: "pm-task-card-meta" },
					chip,
					childItems.length > 0 ? h("span", { className: "pm-child-count" }, "子需求 " + String(doneChildren) + "/" + String(childItems.length)) : null,
				),
				todo.note ? h("div", { className: "pm-task-card-note", title: todo.note }, todo.note) : null,
				result !== ""
					? h(
							"div",
							{ className: "pm-todo-result" + (resultOpen ? " pm-todo-result-open" : "") },
							h("span", { className: "pm-todo-result-label" }, "结果"),
							h("span", { className: "pm-todo-result-text", title: resultOpen ? "" : result }, result),
							h(
								"button",
								{ type: "button", className: "pm-result-toggle", onClick: () => setResultOpen((previous) => !previous), "aria-expanded": resultOpen ? "true" : "false" },
								resultOpen ? "收起" : "展开",
							),
						)
					: null,
				childItems.length > 0
					? h(
							"div",
							{ className: "pm-task-card-children" },
							shownChildren.map((child) =>
								h(SubItem, {
									key: child.id,
									todo: child,
									today,
									busy: props.busy,
									onToggle: () => props.onToggleChild(child),
									onEdit: () => props.onEditChild(child),
									onDelete: () => props.onDeleteChild(child),
									onPickPriority: (id) => props.onPickChildPriority(child, id),
								}),
							),
							childItems.length > limit
								? h(
										"button",
										{ type: "button", className: "pm-task-card-more", onClick: props.onToggleExpand, "aria-expanded": expanded ? "true" : "false" },
										expanded ? "收起子需求" : "还有 " + String(childItems.length - limit) + " 条子需求",
									)
								: null,
						)
					: null,
				h(
					"div",
					{ className: "pm-task-card-foot" },
					h("button", { type: "button", className: "pm-card-act", onClick: props.onAddChild, disabled: props.busy, title: "在此大需求下添加子需求" }, "＋子需求"),
					h("button", { type: "button", className: "pm-card-act", onClick: props.onEdit, disabled: props.busy, title: "编辑", "aria-label": "编辑" }, "✎ 编辑"),
					h(
						"button",
						{
							type: "button",
							className: "pm-card-act" + (props.selected ? " pm-card-act-on" : ""),
							onClick: props.onSelectToggle,
							disabled: props.busy,
							title: "选中后可批量调整优先级",
						},
						props.selected ? "已选中" : "选择",
					),
					h("button", { type: "button", className: "pm-card-act pm-card-act-danger", onClick: props.onDelete, disabled: props.busy, title: "删除", "aria-label": "删除" }, "删除"),
				),
			);
		}

		function EditTodoForm(props) {
			const draft = props.draft;
			const candidates = props.candidates || [];
			return h(
				"form",
				{ className: "pm-edit-wrap" + (props.isChild ? " pm-edit-child" : ""), onSubmit: props.onSave },
				h(
					"div",
					{ className: "pm-edit-row" },
					h("input", {
						className: "pm-input pm-edit-title",
						value: draft.title,
						onChange: (event) => props.onDraft({ title: event.target.value }),
						placeholder: "待办内容",
						maxLength: 200,
						"aria-label": "待办标题",
					}),
					h("input", {
						className: "pm-input pm-edit-date",
						type: "date",
						value: draft.deadline,
						onChange: (event) => props.onDraft({ deadline: event.target.value }),
						"aria-label": "截止日期",
					}),
				),
				h(
					"div",
					{ className: "pm-edit-row" },
					h("span", { className: "pm-form-label" }, "优先级"),
					h(
						"div",
						{ className: "pm-pri-group", role: "group", "aria-label": "优先级" },
						PRIORITIES.map((item) =>
							h(
								"button",
								{
									key: item.id,
									type: "button",
									className: "pm-pri-option" + (draft.priority === item.id ? " pm-pri-option-active" : ""),
									style: { "--pri-color": item.color },
									onClick: () => props.onDraft({ priority: item.id }),
									"aria-pressed": draft.priority === item.id ? "true" : "false",
								},
								h("span", { className: "pm-pri-option-dot", "aria-hidden": "true" }),
								item.label,
							),
						),
					),
					h("span", { className: "pm-form-label" }, "所属大需求"),
					h(
						"select",
						{
							className: "pm-input pm-select",
							value: draft.parentId,
							onChange: (event) => props.onDraft({ parentId: event.target.value }),
							"aria-label": "所属大需求",
						},
						h("option", { value: "" }, "不属于大需求（独立需求）"),
						candidates.map((todo) => h("option", { key: todo.id, value: todo.id }, todo.title)),
					),
				),
				h(
					"div",
					{ className: "pm-edit-row" },
					h(
						"label",
						{ className: "pm-edit-field" },
						h("span", { className: "pm-form-label" }, "结果 / 结论"),
						h("textarea", {
							className: "pm-input pm-textarea",
							value: draft.result,
							onChange: (event) => props.onDraft({ result: event.target.value }),
							placeholder: "做完之后填写结果、结论、数据或遗留问题（可选）；保存后在列表里以「结果」块展示，可展开查看全文",
							rows: 3,
							"aria-label": "结果",
						}),
					),
					h(
						"label",
						{ className: "pm-edit-field" },
						h("span", { className: "pm-form-label" }, "备注"),
						h("textarea", {
							className: "pm-input pm-textarea",
							value: draft.note,
							onChange: (event) => props.onDraft({ note: event.target.value }),
							placeholder: "备注（可选）",
							rows: 2,
							"aria-label": "备注",
						}),
					),
				),
				h(
					"div",
					{ className: "pm-edit-actions" },
					h("button", { type: "button", className: "pm-btn pm-btn-primary pm-btn-sm", onClick: props.onSave, disabled: props.busy || draft.title.trim() === "", "aria-label": "保存" }, "保存"),
					h("button", { type: "button", className: "pm-btn pm-btn-ghost pm-btn-sm", onClick: props.onCancel, disabled: props.busy, "aria-label": "取消" }, "取消"),
					props.childCount > 0 && draft.parentId !== ""
						? h("span", { className: "pm-edit-hint" }, "该需求有 " + String(props.childCount) + " 条子需求，保存后它们会变为独立需求")
						: null,
				),
			);
		}

		function ProjectRow(props) {
			const project = props.project;
			const open = project.todos.filter((todo) => todo.status !== "done");
			const overdue = open.filter((todo) => todo.deadline && todo.deadline < props.today).length;
			const badgeClass =
				overdue > 0 ? "pm-project-badge pm-project-badge-danger" : open.length > 0 ? "pm-project-badge" : "pm-project-badge pm-project-badge-empty";
			return h(
				"button",
				{
					type: "button",
					className: "pm-project-row" + (props.active ? " pm-project-row-active" : ""),
					onClick: props.onSelect,
					"aria-pressed": props.active ? "true" : "false",
					title: project.name,
				},
				h("span", { className: "pm-dot", style: { background: project.color || "#4d6bfe" }, "aria-hidden": "true" }),
				h("span", { className: "pm-project-name" }, project.name),
				h("span", { className: badgeClass, title: overdue > 0 ? String(overdue) + " 条逾期" : String(open.length) + " 条未完成" }, overdue > 0 ? String(overdue) : String(open.length)),
			);
		}

		function GanttChart(props) {
			const projects = props.projects;
			const today = props.today;
			const current = weekInfo(today);
			const tasks = [];
			for (const project of projects) {
				for (const todo of project.todos) {
					if (todo.deadline) tasks.push({ project, todo, week: weekInfo(todo.deadline) });
				}
			}
			if (tasks.length === 0) {
				return h(
					"section",
					{ className: "pm-card pm-gantt-card" },
					h("div", { className: "pm-card-head" }, h("div", { className: "pm-card-title-wrap" }, h("h3", { className: "pm-card-title" }, "时间进度 · 甘特图（按周）"))),
					h("div", { className: "pm-gantt-note" }, "还没有带截止日期的待办。添加截止日期后，这里会自动生成按周排布的时间进度图。"),
				);
			}
			const taskStarts = tasks.map((task) => task.week.startKey).sort();
			const taskEnds = tasks.map((task) => task.week.endKey).sort();
			const paddedStart = formatDateKey(addDays(parseDateKey(current.startKey), -7));
			const paddedEnd = formatDateKey(addDays(parseDateKey(current.startKey), 21));
			const rangeStart = taskStarts[0] < paddedStart ? taskStarts[0] : paddedStart;
			const rangeEnd = taskEnds[taskEnds.length - 1] > paddedEnd ? taskEnds[taskEnds.length - 1] : paddedEnd;
			const weeks = enumerateWeeks(rangeStart, rangeEnd, 60);
			const rows = projects.map((project) => {
				const items = tasks.filter((item) => item.project.id === project.id);
				if (items.length === 0) return { project, empty: true, cells: [] };
				const first = items.reduce((min, item) => (item.week.startKey < min ? item.week.startKey : min), items[0].week.startKey);
				const last = items.reduce((max, item) => (item.week.startKey > max ? item.week.startKey : max), items[0].week.startKey);
				const cells = weeks.map((week) => {
					const inSpan = week.startKey >= first && week.startKey <= last;
					const cellTasks = items.filter((item) => item.week.key === week.key);
					if (cellTasks.length === 0) return { week, inSpan, empty: true };
					const priority = cellTasks.some((item) => item.todo.priority === "high")
						? "high"
						: cellTasks.some((item) => item.todo.priority === "medium")
							? "medium"
							: "low";
					const done = cellTasks.every((item) => item.todo.status === "done");
					const overdue = cellTasks.some((item) => item.todo.status !== "done" && item.todo.deadline < today);
					return {
						week,
						inSpan: true,
						empty: false,
						count: cellTasks.length,
						priority,
						done,
						overdue,
						title: week.label + " " + week.rangeLabel + "：" + cellTasks.map((item) => item.todo.title).join("；"),
					};
				});
				return { project, empty: false, cells };
			});
			let total = tasks.length;
			let doneCount = 0;
			let overdueCount = 0;
			for (const task of tasks) {
				if (task.todo.status === "done") doneCount += 1;
				else if (task.todo.deadline < today) overdueCount += 1;
			}
			const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
			const gridStyle = { gridTemplateColumns: "150px repeat(" + String(weeks.length) + ", minmax(34px, 1fr))" };
			const headerCells = weeks.map((week) =>
				h(
					"div",
					{ key: "h-" + week.key, className: "pm-gantt-weekhead" + (week.key === current.key ? " pm-gantt-now" : ""), title: week.label + " " + week.rangeLabel },
					h("span", { className: "pm-gantt-week-label" }, week.label),
					h("span", { className: "pm-gantt-week-date" }, week.rangeLabel.split("–")[0]),
				),
			);
			const bodyCells = [];
			for (const row of rows) {
				bodyCells.push(
					h(
						"div",
						{ key: "n-" + row.project.id, className: "pm-gantt-name" },
						h("span", { className: "pm-dot", style: { background: row.project.color || "#4d6bfe" }, "aria-hidden": "true" }),
						h("span", { className: "pm-gantt-name-text", title: row.project.name }, row.project.name),
					),
				);
				if (row.empty) {
					bodyCells.push(
						h("div", { key: "e-" + row.project.id, className: "pm-gantt-cell pm-gantt-span", style: { gridColumn: "2 / span " + String(weeks.length), justifyContent: "flex-start", paddingLeft: "8px", fontSize: "10px" }, title: "该项目还没有带截止日期的待办" }, "无排期"),
					);
					continue;
				}
				for (const cell of row.cells) {
					const className =
						"pm-gantt-cell" +
						(cell.empty ? (cell.inSpan ? " pm-gantt-span" : "") : " pm-gantt-filled pm-gantt-pri-" + cell.priority) +
						(!cell.empty && cell.done ? " pm-gantt-done" : "") +
						(!cell.empty && cell.overdue ? " pm-gantt-overdue" : "") +
						(cell.week.key === current.key ? " pm-gantt-now-col" : "");
					bodyCells.push(h("div", { key: row.project.id + "-" + cell.week.key, className, title: cell.empty ? cell.week.label + " " + cell.week.rangeLabel : cell.title }, cell.empty ? "" : String(cell.count)));
				}
			}
			return h(
				"section",
				{ className: "pm-card pm-gantt-card" },
				h(
					"div",
					{ className: "pm-card-head" },
					h(
						"div",
						{ className: "pm-card-title-wrap" },
						h("h3", { className: "pm-card-title" }, "时间进度 · 甘特图（按周）"),
						h("span", { className: "pm-card-sub" }, String(weeks.length) + " 周 · 已排期 " + String(total) + " 项 · 完成 " + String(doneCount) + "/" + String(total) + "（" + String(percent) + "%）" + (overdueCount > 0 ? " · 逾期 " + String(overdueCount) : "")),
					),
					h(
						"div",
						{ className: "pm-legend" },
						PRIORITIES.map((priority) => h("span", { key: priority.id, className: "pm-legend-item" }, h("i", { className: "pm-legend-dot", style: { background: priority.color } }), priority.label)),
					),
				),
				h("div", { className: "pm-gantt-scroll" }, h("div", { className: "pm-gantt", style: gridStyle }, h("div", { className: "pm-gantt-corner" }, "项目 / 周"), headerCells, bodyCells)),
				h("div", { className: "pm-gantt-note" }, "每格数字 = 该周到期的待办数；颜色 = 该周最高优先级；红色描边表示有逾期。当前周列高亮显示。"),
			);
		}

		function WeeklyNodes(props) {
			const project = props.project;
			const today = props.today;
			const current = weekInfo(today);
			const groups = new Map();
			for (const todo of project.todos) {
				if (!todo.deadline) continue;
				const info = weekInfo(todo.deadline);
				const group = groups.get(info.key) || { info, total: 0, done: 0, open: 0, overdue: 0 };
				group.total += 1;
				if (todo.status === "done") group.done += 1;
				else {
					group.open += 1;
					if (todo.deadline < today) group.overdue += 1;
				}
				groups.set(info.key, group);
			}
			groups.set(current.key, groups.get(current.key) || { info: current, total: 0, done: 0, open: 0, overdue: 0 });
			const keys = [...groups.keys()].sort();
			const firstInfo = groups.get(keys[0]).info;
			const lastInfo = groups.get(keys[keys.length - 1]).info;
			const startKey = firstInfo.startKey < current.startKey ? firstInfo.startKey : current.startKey;
			const endKey = lastInfo.endKey > current.endKey ? lastInfo.endKey : current.endKey;
			const weeks = enumerateWeeks(startKey, endKey, 40).map((info) => groups.get(info.key) || { info, total: 0, done: 0, open: 0, overdue: 0 });
			const openTotal = project.todos.filter((todo) => todo.status !== "done").length;
			return h(
				"div",
				{ className: "pm-weeks" },
				h(
					"button",
					{
						type: "button",
						className: "pm-week-chip pm-week-chip-all" + (props.weekFilter === null ? " pm-week-chip-active" : ""),
						onClick: () => props.onSelectWeek(null),
						title: "显示全部待办",
					},
					h("span", { className: "pm-week-chip-title" }, "全部"),
					h("span", { className: "pm-week-chip-meta" }, String(openTotal) + " 未完成 / " + String(project.todos.length) + " 项"),
				),
				weeks.map((group) =>
					h(
						"button",
						{
							key: group.info.key,
							type: "button",
							className:
								"pm-week-chip" +
								(props.weekFilter === group.info.key ? " pm-week-chip-active" : "") +
								(group.info.key === current.key ? " pm-week-chip-current" : "") +
								(group.total === 0 ? " pm-week-chip-empty" : ""),
							onClick: () => props.onSelectWeek(props.weekFilter === group.info.key ? null : group.info.key),
							title: group.info.label + " " + group.info.rangeLabel + "：共 " + String(group.total) + " 项，完成 " + String(group.done) + " 项" + (group.overdue > 0 ? "，逾期 " + String(group.overdue) + " 项" : ""),
						},
						group.overdue > 0 ? h("span", { className: "pm-week-chip-dot", "aria-hidden": "true" }) : null,
						h("span", { className: "pm-week-chip-title" }, group.info.label),
						h("span", { className: "pm-week-chip-meta" }, group.total === 0 ? "—" : String(group.done) + "/" + String(group.total)),
					),
				),
			);
		}

		/* ------------------------------ 主面板 ------------------------------ */

		function ProjectManagerPanel() {
			const [state, setState] = React.useState(null);
			const [error, setError] = React.useState(null);
			const [loading, setLoading] = React.useState(true);
			const [busy, setBusy] = React.useState(false);
			const [selectedId, setSelectedId] = React.useState(loadSelectedId);
			const [sortMode, setSortMode] = React.useState(loadSortMode);
			const [columnMode, setColumnMode] = React.useState(loadColumnMode);
			const [weekFilter, setWeekFilter] = React.useState(null);
			const [collapsed, setCollapsed] = React.useState({});
			const [selectedIds, setSelectedIds] = React.useState([]);
			const [doneOpen, setDoneOpen] = React.useState(loadDoneOpen);
			const [addingProject, setAddingProject] = React.useState(false);
			const [projectName, setProjectName] = React.useState("");
			const [title, setTitle] = React.useState("");
			const [deadline, setDeadline] = React.useState("");
			const [priority, setPriority] = React.useState("medium");
			const [parentId, setParentId] = React.useState("");
			const [editingId, setEditingId] = React.useState(null);
			const [editDraft, setEditDraft] = React.useState(null);
			const projectInputRef = React.useRef(null);
			const titleInputRef = React.useRef(null);

			const applyState = React.useCallback((payload) => {
				if (payload && payload.state) {
					setState(payload.state);
					setError(null);
				}
			}, []);

			const refresh = React.useCallback(
				async (quiet) => {
					try {
						const payload = await callApi({ action: "state" });
						applyState(payload);
					} catch (cause) {
						if (quiet !== true) setError(errorText(cause));
					} finally {
						setLoading(false);
					}
				},
				[applyState],
			);

			React.useEffect(() => {
				let alive = true;
				const tick = () => {
					if (alive) refresh(true);
				};
				refresh(false);
				const timer = window.setInterval(tick, 12000);
				const onFocus = () => tick();
				window.addEventListener("focus", onFocus);
				return () => {
					alive = false;
					window.clearInterval(timer);
					window.removeEventListener("focus", onFocus);
				};
			}, [refresh]);

			const mutate = React.useCallback(
				async (payload) => {
					setBusy(true);
					try {
						const result = await callApi(payload);
						applyState(result);
						return result;
					} catch (cause) {
						setError(errorText(cause));
						return null;
					} finally {
						setBusy(false);
					}
				},
				[applyState],
			);

			const projects = state && Array.isArray(state.projects) ? state.projects : [];
			const selected = projects.find((project) => project.id === selectedId) || projects[0] || null;

			React.useEffect(() => {
				if (selected && selected.id !== selectedId) setSelectedId(selected.id);
			}, [selected, selectedId]);

			React.useEffect(() => {
				rememberSelectedId(selectedId);
			}, [selectedId]);

			React.useEffect(() => {
				rememberSortMode(sortMode);
			}, [sortMode]);

			React.useEffect(() => {
				rememberColumnMode(columnMode);
			}, [columnMode]);

			React.useEffect(() => {
				rememberDoneOpen(doneOpen);
			}, [doneOpen]);

			const selectedTodos = selected ? selected.todos : [];
			const tree = React.useMemo(() => buildTodoTree(selectedTodos), [selectedTodos]);
			const today = todayKey();
			const currentWeek = weekInfo(today);

			const matchingIds = React.useMemo(() => {
				if (weekFilter === null) return null;
				const ids = new Set();
				for (const todo of selectedTodos) {
					if (todo.deadline && weekKeyOf(todo.deadline) === weekFilter) ids.add(todo.id);
				}
				return ids;
			}, [selectedTodos, weekFilter]);

			const visibleRoots = React.useMemo(() => {
				const roots = sortTodos(tree.roots, sortMode);
				if (matchingIds === null) return roots.map((root) => ({ root, children: null }));
				return roots
					.map((root) => {
						const children = sortTodos(tree.childrenByParent.get(root.id) || [], sortMode).filter((child) => matchingIds.has(child.id));
						const selfMatches = matchingIds.has(root.id);
						if (!selfMatches && children.length === 0) return null;
						return { root, children, selfMatches };
					})
					.filter(Boolean);
			}, [tree, sortMode, matchingIds]);

			/** 未完成 / 已完成分两组：已完成的默认收进底部折叠区，保持列表简洁。 */
			const displayGroups = React.useMemo(() => {
				const active = [];
				const done = [];
				for (const entry of visibleRoots) {
					const allChildren = tree.childrenByParent.get(entry.root.id) || [];
					const hasOpenChild = allChildren.some((child) => child.status !== "done");
					if (entry.root.status === "done" && !hasOpenChild) done.push(entry);
					else active.push(entry);
				}
				return { active, done };
			}, [visibleRoots, tree]);

			const totals = React.useMemo(() => {
				let open = 0;
				let overdue = 0;
				let done = 0;
				for (const project of projects) {
					for (const todo of project.todos) {
						if (todo.status === "done") done += 1;
						else {
							open += 1;
							if (todo.deadline && todo.deadline < today) overdue += 1;
						}
					}
				}
				return { open, overdue, done };
			}, [projects, today]);

			React.useEffect(() => {
				setWeekFilter(null);
				setParentId("");
				setEditingId(null);
				setEditDraft(null);
				setSelectedIds([]);
			}, [selectedId]);

			/** 待办被删除后，把已选中集合里失效的 id 清掉。 */
			React.useEffect(() => {
				if (selectedIds.length === 0) return;
				const alive = new Set(selectedTodos.map((todo) => todo.id));
				const kept = selectedIds.filter((id) => alive.has(id));
				if (kept.length !== selectedIds.length) setSelectedIds(kept);
			}, [selectedTodos, selectedIds]);

			const startCreateProject = () => {
				setAddingProject(true);
				window.setTimeout(() => {
					if (projectInputRef.current) projectInputRef.current.focus();
				}, 0);
			};

			const createProject = async (event) => {
				event.preventDefault();
				const name = projectName.trim();
				if (name === "") return;
				const result = await mutate({ action: "createProject", name });
				if (result) {
					setProjectName("");
					setAddingProject(false);
					if (typeof result.projectId === "string") setSelectedId(result.projectId);
				}
			};

			const deleteProject = async () => {
				if (!selected) return;
				const okToDelete = window.confirm("删除项目「" + selected.name + "」及其全部待办？此操作不可撤销。");
				if (!okToDelete) return;
				const result = await mutate({ action: "deleteProject", projectId: selected.id });
				if (result) setSelectedId(null);
			};

			const startAddChild = (todo) => {
				setParentId(todo.id);
				window.setTimeout(() => {
					if (titleInputRef.current) titleInputRef.current.focus();
				}, 0);
			};

			const addTodo = async (event) => {
				event.preventDefault();
				if (!selected) return;
				const value = title.trim();
				if (value === "") return;
				const result = await mutate({
					action: "addTodo",
					projectId: selected.id,
					title: value,
					deadline: deadline === "" ? null : deadline,
					priority: priority,
					parentId: parentId === "" ? null : parentId,
				});
				if (result) {
					setTitle("");
					setDeadline("");
					setPriority("medium");
					if (titleInputRef.current) titleInputRef.current.focus();
				}
			};

			const toggleTodo = (todo) => {
				if (!selected) return;
				mutate({ action: "toggleTodo", projectId: selected.id, todoId: todo.id });
			};

			const pickPriority = (todo, id) => {
				if (!selected) return;
				mutate({ action: "setTodoPriority", projectId: selected.id, todoId: todo.id, priority: id });
			};

			const toggleSelect = (todo) => {
				setSelectedIds((previous) => (previous.includes(todo.id) ? previous.filter((id) => id !== todo.id) : [...previous, todo.id]));
			};

			const clearSelection = () => setSelectedIds([]);

			/** 选中当前列表里可见的待办（含已展开的子需求）。 */
			const selectAllVisible = () => {
				const ids = [];
				for (const entry of displayGroups.active) {
					ids.push(entry.root.id);
					const allChildren = tree.childrenByParent.get(entry.root.id) || [];
					if (!entryExpanded(entry.root, allChildren.length)) continue;
					const childItems = entry.children === null ? sortTodos(allChildren, sortMode) : entry.children;
					for (const child of childItems) ids.push(child.id);
				}
				setSelectedIds(ids);
			};

			/** 批量设置选中待办的优先级：一次请求写完，避免逐条刷新。 */
			const bulkSetPriority = async (priority) => {
				if (!selected || selectedIds.length === 0) return;
				const result = await mutate({ action: "setTodosPriority", projectId: selected.id, todoIds: selectedIds, priority });
				if (result) setSelectedIds([]);
			};

			const deleteTodo = (todo) => {
				if (!selected) return;
				const childCount = (tree.childrenByParent.get(todo.id) || []).length;
				const message = childCount > 0 ? "删除大需求「" + todo.title + "」及其 " + String(childCount) + " 条子需求？" : "删除待办「" + todo.title + "」？";
				if (!window.confirm(message)) return;
				mutate({ action: "deleteTodo", projectId: selected.id, todoId: todo.id });
			};

			/** 卡片默认只预览前几条子需求，超过预览条数时可展开查看全部。 */
			const entryExpanded = (root, childCount) => {
				const override = collapsed[root.id];
				if (typeof override === "boolean") return override;
				return childCount <= 4;
			};

			const toggleExpand = (root, childCount) => {
				const next = !entryExpanded(root, childCount);
				setCollapsed((previous) => ({ ...previous, [root.id]: next }));
			};

			const startEdit = (todo) => {
				setEditingId(todo.id);
				setEditDraft({
					title: todo.title,
					deadline: todo.deadline || "",
					priority: todo.priority || "medium",
					note: todo.note || "",
					result: todo.result || "",
					parentId: todo.parentId || "",
				});
			};

			const changeDraft = (patch) => {
				setEditDraft((previous) => (previous ? { ...previous, ...patch } : previous));
			};

			const cancelEdit = () => {
				setEditingId(null);
				setEditDraft(null);
			};

			const saveEdit = async (event) => {
				if (event && typeof event.preventDefault === "function") event.preventDefault();
				if (!selected || editingId === null || editDraft === null) return;
				const value = editDraft.title.trim();
				if (value === "") return;
				const result = await mutate({
					action: "updateTodo",
					projectId: selected.id,
					todoId: editingId,
					title: value,
					deadline: editDraft.deadline === "" ? null : editDraft.deadline,
					priority: editDraft.priority,
					note: editDraft.note,
					result: editDraft.result || "",
					parentId: editDraft.parentId === "" ? null : editDraft.parentId,
				});
				if (result) {
					setEditingId(null);
					setEditDraft(null);
				}
			};

			const parentTodo = parentId === "" ? null : selectedTodos.find((todo) => todo.id === parentId) || null;

			const head = h(
				"header",
				{ className: "pm-head" },
				h(
					"div",
					{ className: "pm-head-main" },
					h("h1", { className: "pm-title" }, "项目管理"),
					h(
						"p",
						{ className: "pm-sub" },
						h("span", null, h("b", null, String(projects.length)), "个项目"),
						h("span", null, h("b", null, String(totals.open)), "条未完成"),
						h("span", null, h("b", null, String(totals.done)), "条已完成"),
						totals.overdue > 0 ? h("span", { className: "pm-sub-danger" }, h("b", null, String(totals.overdue)), "条已逾期") : null,
						h("span", { className: "pm-sub-path" }, "数据文件 ", h("code", null, "~/.dsh/project-manager/projects.json")),
					),
				),
				h(
					"div",
					{ className: "pm-head-actions" },
					h("button", { type: "button", className: "pm-btn pm-btn-ghost", onClick: () => refresh(false), disabled: busy }, "刷新"),
					h("button", { type: "button", className: "pm-btn pm-btn-primary", onClick: startCreateProject }, "+ 新建项目"),
				),
			);

			const errorBar = error
				? h(
						"div",
						{ className: "pm-error", role: "alert" },
						h("span", null, error),
						h("button", { type: "button", className: "pm-error-close", onClick: () => setError(null), "aria-label": "关闭提示" }, "×"),
					)
				: null;

			let body;
			if (loading) {
				body = h("div", { className: "pm-empty pm-loading" }, "正在加载项目数据…");
			} else if (projects.length === 0) {
				body = h(
					"div",
					{ className: "pm-empty" },
					h("div", { className: "pm-title", style: { fontSize: "16px" } }, "还没有项目"),
					h("div", null, "点击右上角「+ 新建项目」创建第一个项目，然后在项目里添加待办和截止日期。"),
					h("div", null, "也可以直接告诉对话中的 Agent：帮我给「示例项目」加一条待办……"),
				);
			} else {
				const projectList = h(
					"aside",
					{ className: "pm-card pm-projects" },
					h("div", null, h("span", { className: "pm-projects-title" }, "项目")),
					addingProject
						? h(
								"form",
								{ className: "pm-inline-form", onSubmit: createProject },
								h("input", {
									ref: projectInputRef,
									className: "pm-input",
									value: projectName,
									onChange: (event) => setProjectName(event.target.value),
									placeholder: "项目名称",
									maxLength: 60,
									"aria-label": "项目名称",
								}),
								h("button", { type: "submit", className: "pm-btn pm-btn-primary pm-btn-sm", disabled: busy || projectName.trim() === "" }, "创建"),
								h(
									"button",
									{
										type: "button",
										className: "pm-btn pm-btn-ghost pm-btn-sm",
										onClick: () => {
											setAddingProject(false);
											setProjectName("");
										},
									},
									"取消",
								),
							)
						: null,
					h(
						"div",
						{ className: "pm-project-list" },
						projects.map((project) =>
							h(ProjectRow, {
								key: project.id,
								project,
								today,
								active: selected !== null && project.id === selected.id,
								onSelect: () => setSelectedId(project.id),
							}),
						),
					),
				);

				const rootOptions = sortTodos(tree.roots.filter((todo) => todo.status !== "done" || todo.id === parentId), "deadline");
				const openCount = selectedTodos.filter((todo) => todo.status !== "done").length;
				const childTotal = selectedTodos.length - tree.roots.length;

				const toolbar = h(
					"div",
					{ className: "pm-main-actions" },
					h(
						"div",
						{ className: "pm-sort", role: "group", "aria-label": "卡片每行数量" },
						h("span", { className: "pm-sort-label" }, "每行"),
						COLUMN_MODES.map((mode) =>
							h(
								"button",
								{
									key: mode.id,
									type: "button",
									className: "pm-sort-btn" + (columnMode === mode.id ? " pm-sort-btn-active" : ""),
									onClick: () => setColumnMode(mode.id),
									"aria-pressed": columnMode === mode.id ? "true" : "false",
									title: mode.id === "auto" ? "按窗口宽度自动排列" : "每行 " + mode.label + " 张卡片",
								},
								mode.label,
							),
						),
					),
					h(
						"div",
						{ className: "pm-sort", role: "group", "aria-label": "待办排序方式" },
						h("span", { className: "pm-sort-label" }, "排序"),
						SORT_MODES.map((mode) =>
							h(
								"button",
								{
									key: mode.id,
									type: "button",
									className: "pm-sort-btn" + (sortMode === mode.id ? " pm-sort-btn-active" : ""),
									onClick: () => setSortMode(mode.id),
									"aria-pressed": sortMode === mode.id ? "true" : "false",
									title: mode.hint,
								},
								mode.label,
							),
						),
						h("span", { className: "pm-sort-hint", title: "固定规则：未完成排在已完成之前，同状态内 高 → 中 → 低" }, "未完成 → 已完成 · 高→低"),
					),
					h("button", { type: "button", className: "pm-btn pm-btn-danger-ghost", onClick: deleteProject, disabled: busy, title: "删除项目" }, "删除项目"),
				);

				const cardGridStyle = columnMode === "auto" ? undefined : { gridTemplateColumns: "repeat(" + columnMode + ", minmax(0, 1fr))" };

				const filterBar =
					weekFilter === null
						? null
						: h(
								"div",
								{ className: "pm-filter-note" },
								h("span", null, "筛选：", h("b", null, weekInfo(selectedTodos.find((todo) => todo.deadline && weekKeyOf(todo.deadline) === weekFilter)?.deadline || today).label), " 当周到期的待办"),
								h("button", { type: "button", className: "pm-filter-clear", onClick: () => setWeekFilter(null) }, "清除筛选"),
							);

				const form = h(
					"form",
					{ className: "pm-form", onSubmit: addTodo },
					h(
						"div",
						{ className: "pm-form-row" },
						h("input", {
							ref: titleInputRef,
							className: "pm-input pm-todo-title-input",
							value: title,
							onChange: (event) => setTitle(event.target.value),
							placeholder: parentTodo ? "输入子需求内容（属于「" + parentTodo.title + "」）" : "输入待办任务，例如：完成 M2 概要设计评审",
							maxLength: 200,
							"aria-label": "待办任务",
						}),
						h("input", {
							className: "pm-input pm-todo-date-input",
							type: "date",
							value: deadline,
							onChange: (event) => setDeadline(event.target.value),
							"aria-label": "截止日期",
							title: "截止日期",
						}),
						h("button", { type: "submit", className: "pm-btn pm-btn-primary", disabled: busy || title.trim() === "" }, "添加"),
					),
					h(
						"div",
						{ className: "pm-form-options" },
						h("span", { className: "pm-form-label" }, "优先级"),
						h(
							"div",
							{ className: "pm-pri-group", role: "group", "aria-label": "优先级" },
							PRIORITIES.map((item) =>
								h(
									"button",
									{
										key: item.id,
										type: "button",
										className: "pm-pri-option" + (priority === item.id ? " pm-pri-option-active" : ""),
										style: { "--pri-color": item.color },
										onClick: () => setPriority(item.id),
										"aria-pressed": priority === item.id ? "true" : "false",
									},
									h("span", { className: "pm-pri-option-dot", "aria-hidden": "true" }),
									item.label,
								),
							),
						),
						h("span", { className: "pm-form-label" }, "所属大需求"),
						h(
							"select",
							{
								className: "pm-input pm-select",
								value: parentId,
								onChange: (event) => setParentId(event.target.value),
								"aria-label": "所属大需求",
							},
							h("option", { value: "" }, "不属于大需求（独立需求）"),
							rootOptions.map((todo) => h("option", { key: todo.id, value: todo.id }, todo.title)),
						),
						parentTodo
							? h(
									"span",
									{ className: "pm-parent-hint" },
									"→ 子需求：",
									h("b", { title: parentTodo.title }, parentTodo.title),
									h(
										"button",
										{ type: "button", className: "pm-parent-clear", onClick: () => setParentId(""), "aria-label": "取消父需求" },
										"×",
									),
								)
							: null,
					),
				);

				const renderEntry = ({ root, children, selfMatches }) => {
					const allChildren = tree.childrenByParent.get(root.id) || [];
					const childItems = children === null ? sortTodos(allChildren, sortMode) : children;
					const expanded = entryExpanded(root, childItems.length);
					const editingChild = editingId === null ? null : childItems.find((child) => child.id === editingId) || null;
					const shownChildren = editingChild === null ? childItems : childItems.filter((child) => child.id !== editingChild.id);
					return h(
						React.Fragment,
						{ key: root.id },
						editingId === root.id && editDraft !== null
							? h(EditTodoForm, {
									todo: root,
									draft: editDraft,
									candidates: tree.roots.filter((item) => item.id !== root.id),
									busy,
									isChild: false,
									childCount: allChildren.length,
									onDraft: changeDraft,
									onSave: saveEdit,
									onCancel: cancelEdit,
								})
							: h(TodoCard, {
									todo: root,
									today,
									busy,
									muted: matchingIds !== null && selfMatches === false,
									selected: selectedIds.includes(root.id),
									childTodos: shownChildren,
									expanded,
									onToggleExpand: () => toggleExpand(root, childItems.length),
									onSelectToggle: () => toggleSelect(root),
									onToggle: () => toggleTodo(root),
									onPickPriority: (id) => pickPriority(root, id),
									onAddChild: () => startAddChild(root),
									onEdit: () => startEdit(root),
									onDelete: () => deleteTodo(root),
									onToggleChild: (child) => toggleTodo(child),
									onEditChild: (child) => startEdit(child),
									onDeleteChild: (child) => deleteTodo(child),
									onPickChildPriority: (child, id) => pickPriority(child, id),
								}),
						editingChild !== null && editDraft !== null
							? h(EditTodoForm, {
									key: "edit-" + editingChild.id,
									todo: editingChild,
									draft: editDraft,
									candidates: tree.roots.filter((item) => item.id !== editingChild.id),
									busy,
									isChild: true,
									childCount: 0,
									onDraft: changeDraft,
									onSave: saveEdit,
									onCancel: cancelEdit,
								})
							: null,
					);
				};

				const bulkBar =
					selectedIds.length === 0
						? null
						: h(
								"div",
								{ className: "pm-bulk", role: "group", "aria-label": "批量调整优先级" },
								h("span", { className: "pm-bulk-count" }, "已选 " + String(selectedIds.length) + " 项"),
								h("span", { className: "pm-form-label" }, "设为优先级"),
								PRIORITIES.map((item) =>
									h(
										"button",
										{
											key: item.id,
											type: "button",
											className: "pm-bulk-pri",
											style: { "--pri-color": item.color },
											onClick: () => bulkSetPriority(item.id),
											disabled: busy,
											title: "把选中的 " + String(selectedIds.length) + " 条待办设为「" + item.label + "」优先级",
										},
										h("span", { className: "pm-pri-option-dot", "aria-hidden": "true" }),
										item.label,
									),
								),
								h(
									"button",
									{
										type: "button",
										className: "pm-bulk-pri",
										onClick: selectAllVisible,
										disabled: busy,
										style: { "--pri-color": "var(--dsw-alias-border-l2,rgba(0,0,0,.14))" },
									},
									"全选可见",
								),
								h("button", { type: "button", className: "pm-filter-clear", onClick: clearSelection, disabled: busy }, "清除选择"),
							);

				const activeGrid =
					displayGroups.active.length === 0
						? h("div", { className: "pm-empty pm-empty-inline" }, weekFilter === null ? "没有未完成的待办。" : "这一周没有未完成的待办。")
						: h("div", { className: "pm-cards", style: cardGridStyle }, displayGroups.active.map(renderEntry));

				const doneSection =
					displayGroups.done.length === 0
						? null
						: h(
								"section",
								{ className: "pm-done-section" },
								h(
									"div",
									{ className: "pm-divider" },
									h("span", { className: "pm-divider-line", "aria-hidden": "true" }),
									h(
										"button",
										{
											type: "button",
											className: "pm-done-head",
											onClick: () => setDoneOpen((previous) => !previous),
											"aria-expanded": doneOpen ? "true" : "false",
											title: doneOpen ? "收起已完成的卡片" : "展开已完成的卡片（可看结果）",
										},
										h("span", { "aria-hidden": "true" }, doneOpen ? "▾" : "▸"),
										"已完成 ",
										h("b", null, String(displayGroups.done.length)),
										" 项",
									),
									h("span", { className: "pm-divider-line", "aria-hidden": "true" }),
								),
								doneOpen ? h("div", { className: "pm-cards", style: cardGridStyle }, displayGroups.done.map(renderEntry)) : null,
							);

				const list =
					displayGroups.active.length === 0 && displayGroups.done.length === 0
						? h("div", { className: "pm-empty pm-empty-inline" }, weekFilter === null ? "这个项目还没有待办，先添加一条吧。" : "这一周没有到期的待办。")
						: h(React.Fragment, null, activeGrid, doneSection);

				const main = h(
					"main",
					{ className: "pm-card pm-main" },
					h(
						"div",
						{ className: "pm-main-head" },
						h(
							"div",
							{ className: "pm-main-title-wrap" },
							h("span", { className: "pm-dot", style: { background: selected.color || "#4d6bfe" }, "aria-hidden": "true" }),
							h("h2", { className: "pm-main-title" }, selected.name),
							h(
								"span",
								{ className: "pm-main-count" },
								String(openCount) + " 条未完成 / 共 " + String(selectedTodos.length) + " 条" + (childTotal > 0 ? " · " + String(childTotal) + " 条子需求" : ""),
							),
						),
						toolbar,
					),
					h(WeeklyNodes, {
						project: selected,
						today,
						weekFilter,
						onSelectWeek: (key) => setWeekFilter(key),
					}),
					filterBar,
					form,
					bulkBar,
					list,
				);

				body = h(
					React.Fragment,
					null,
					h(GanttChart, { projects, today }),
					h("div", { className: "pm-layout" }, projectList, main),
				);
			}

			return h("div", { className: "pm-page" }, head, errorBar, body);
		}

		const inject = ["slots"];

		function apply(ctx) {
			ctx.slots.inject("sidebar.panellist", () =>
				ctx.slots.register(
					{
						name: "sidebar.panellist",
						id: PANEL_ID,
						order: 5,
						label: "项目管理",
					},
					ProjectManagerIcon,
				),
			);
			ctx.slots.inject("main", () =>
				ctx.slots.register(
					{
						name: "main",
						key: PANEL_ID,
					},
					ProjectManagerPanel,
				),
			);
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
