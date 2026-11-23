import {
  AlertTriangle,
  Database,
  Globe,
  Link2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CLIENTS,
  MIRRORS,
  POLICY_PRESETS,
  formatCompactNumber,
  formatNumber,
} from '../lib/clients';
import type {
  CatalogMeta,
  MirrorId,
  OriginType,
  SingBoxFormat,
  TargetId,
} from '../types';

interface ClientWorkbenchProps {
  meta: CatalogMeta;
  target: TargetId;
  singBoxFormat: SingBoxFormat;
  policy: string;
  mirror: MirrorId;
  customMirrorBase: string;
  onChangeTarget: (t: TargetId) => void;
  onChangeSingBoxFormat: (f: SingBoxFormat) => void;
  onChangePolicy: (p: string) => void;
  onChangeMirror: (m: MirrorId) => void;
  onChangeCustomMirrorBase: (u: string) => void;
  onQuickFilterOrigin: (origin: OriginType | 'all') => void;
  onOpenReport: () => void;
}

export function ClientWorkbench({
  meta,
  target,
  singBoxFormat,
  policy,
  mirror,
  customMirrorBase,
  onChangeTarget,
  onChangeSingBoxFormat,
  onChangePolicy,
  onChangeMirror,
  onChangeCustomMirrorBase,
  onQuickFilterOrigin,
  onOpenReport,
}: ClientWorkbenchProps) {
  const { stats } = meta;
  const activeClient = CLIENTS.find((c) => c.id === target)!;

  return (
    <section className="space-y-4">
      {/* KPI Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onQuickFilterOrigin('all')}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left transition hover:border-sky-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-sky-500/40"
        >
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              全部规则集
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {formatNumber(stats.totalRuleSets)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              覆盖 6 大代理客户端
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
            <Database className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onQuickFilterOrigin('local')}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left transition hover:border-emerald-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-emerald-500/40"
        >
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              本地精选 + 原生
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {stats.localCount}
              <span className="ml-1 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                + {stats.noConvertCount}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              Claude / AI / 银行 / WiFiCall
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onQuickFilterOrigin('upstream-site')}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left transition hover:border-indigo-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500/40"
        >
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              规则总条目
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {formatCompactNumber(stats.totalRules)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              Site {formatNumber(stats.upstreamSiteCount)} · IP{' '}
              {formatNumber(stats.upstreamIpCount)}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
            <Globe className="h-4 w-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-left transition hover:border-amber-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-amber-500/40"
        >
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              转换兼容提示
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {stats.skippedDomainRegexCount}
              <span className="ml-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                正则跳过
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              {stats.unsupportedLocalCount} 条 ASN · {stats.binaryOnlyCount} 个仅
              .srs
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
        </button>
      </div>

      {/* Target Client & Snippet Configuration Workbench */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5 text-sky-500" />
            <span>目标客户端</span>
            <span className="font-normal normal-case tracking-normal text-slate-400 dark:text-slate-500">
              — {activeClient.description}
            </span>
          </div>

          {target === 'sing-box' && (
            <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() => onChangeSingBoxFormat('srs')}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition ${
                  singBoxFormat === 'srs'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                .srs 二进制优先
              </button>
              <button
                type="button"
                onClick={() => onChangeSingBoxFormat('json')}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition ${
                  singBoxFormat === 'json'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                .json 源码优先
              </button>
            </div>
          )}
        </div>

        {/* 6-client segmented bar */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {CLIENTS.map((client) => {
            const active = client.id === target;
            const count =
              client.id === 'surge'
                ? (stats.byTarget[client.id] ?? 0) + stats.noConvertCount
                : (stats.byTarget[client.id] ?? 0);
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => onChangeTarget(client.id)}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/30 dark:border-sky-400 dark:bg-sky-500/12 dark:ring-sky-400/20'
                    : 'border-slate-200/80 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`text-sm font-semibold ${
                      active
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {client.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                    {formatNumber(count)}
                  </span>
                </div>
                <span className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {client.formatLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Policy & Mirror Row */}
        <div className="mt-3.5 grid gap-3 border-t border-slate-100 pt-3.5 md:grid-cols-2 dark:border-slate-800/80">
          {/* Policy input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="policy-input"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                策略名 / Outbound
              </label>
              <div className="flex flex-wrap gap-1">
                {POLICY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangePolicy(preset)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition ${
                      policy === preset
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="policy-input"
              type="text"
              value={policy}
              onChange={(e) => onChangePolicy(e.target.value)}
              placeholder="PROXY"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50/70 px-3 font-mono text-xs text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:bg-slate-900"
            />
          </div>

          {/* Raw Mirror selector */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                Raw 订阅源镜像
              </span>
              <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                {MIRRORS.find((m) => m.id === mirror)?.hint}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MIRRORS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMirror(m.id)}
                  className={`h-9 flex-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                    mirror === m.id
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-300'
                      : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {mirror === 'custom' && (
              <input
                type="url"
                value={customMirrorBase}
                onChange={(e) => onChangeCustomMirrorBase(e.target.value)}
                placeholder="例如：https://my-proxy.example.com/MiCat-S/Rule/main"
                className="mt-1 h-9 rounded-lg border border-slate-200 bg-slate-50/70 px-3 font-mono text-xs text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:bg-slate-900"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
