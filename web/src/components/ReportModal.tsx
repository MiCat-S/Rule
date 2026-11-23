import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  ExternalLink,
  GitCommit,
  Search,
  X,
} from 'lucide-react';
import {
  CLIENTS,
  formatBytes,
  formatDateTime,
  formatNumber,
} from '../lib/clients';
import type { CatalogMeta } from '../types';

interface ReportModalProps {
  open: boolean;
  meta: CatalogMeta;
  onClose: () => void;
  onInspectById: (id: string) => void;
}

type ReportTab = 'overview' | 'regex' | 'asn' | 'binary';

export function ReportModal({
  open,
  meta,
  onClose,
  onInspectById,
}: ReportModalProps) {
  const [tab, setTab] = useState<ReportTab>('overview');
  const [regexSearch, setRegexSearch] = useState('');

  const regexEntries = useMemo(() => {
    const q = regexSearch.trim().toLowerCase();
    return Object.entries(meta.reports.skippedDomainRegex).filter(
      ([name]) => !q || name.toLowerCase().includes(q),
    );
  }, [meta.reports.skippedDomainRegex, regexSearch]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                同步状态与转换报告
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                数据来源于 metadata/ 自动构建报告 · 每日 03:17 UTC（北京时间 11:17）更新
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="关闭报告"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-200 bg-slate-50/70 px-5 pt-2 dark:border-slate-800 dark:bg-slate-900/60">
          {(
            [
              ['overview', '同步总览'],
              ['regex', `正则跳过 (${meta.stats.skippedDomainRegexCount})`],
              ['asn', `ASN 跳过 (${meta.stats.unsupportedLocalCount})`],
              ['binary', `仅 .srs (${meta.stats.binaryOnlyCount})`],
            ] as Array<[ReportTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`border-b-2 px-3 py-2 text-xs font-medium transition ${
                tab === id
                  ? 'border-sky-500 text-sky-700 dark:text-sky-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <GitCommit className="h-3.5 w-3.5 text-sky-500" />
                    上游数据源
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                      {meta.upstream.repository}
                    </span>
                    {meta.upstream.source && (
                      <a
                        href={meta.upstream.source}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-sky-600 hover:underline dark:text-sky-400"
                      >
                        {meta.upstream.commit.slice(0, 7)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatNumber(meta.upstream.ruleSets)} 个规则集 ·{' '}
                    {formatNumber(meta.upstream.files)} 个文件 ·{' '}
                    {formatBytes(meta.upstream.bytes)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-emerald-500" />
                    仓库最近提交
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                    {formatDateTime(meta.updatedAt)}
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    Commit: {meta.commit || 'HEAD'} · 分支 {meta.branch}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  各客户端产物统计
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CLIENTS.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {c.label}
                      </div>
                      <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-white">
                        {formatNumber(meta.stats.byTarget[c.id] ?? 0)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {c.formatLabel}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                <p>
                  上游转换器基于修改版{' '}
                  <a
                    href="https://github.com/MiCat-S/rules-generate"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    MiCat-S/rules-generate
                  </a>{' '}
                  （AGPL-3.0）。上游规则来源与许可说明详见{' '}
                  <a
                    href={`https://github.com/${meta.repository}/blob/${meta.branch}/ATTRIBUTION.md`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    ATTRIBUTION.md
                  </a>
                  。
                </p>
              </div>
            </div>
          )}

          {tab === 'regex' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                以下规则集包含上游 <code className="font-mono">domain_regex</code>{' '}
                条目。Mihomo 产物中保留为 <code className="font-mono">DOMAIN-REGEX</code>，sing-box
                保留上游文件；Surge、Loon、Shadowrocket 与 Quantumult X 省略这些条目。点击任意规则可查看详情。
              </p>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={regexSearch}
                  onChange={(e) => setRegexSearch(e.target.value)}
                  placeholder="筛选规则集名称..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 font-mono text-xs outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {regexEntries.map(([name, count]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectById(name);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                      {name}
                    </span>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      省略 {count} 条正则
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'asn' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                本地源规则中的 <code className="font-mono">IP-ASN</code> 无法写入
                sing-box source rule-set JSON，已记录在{' '}
                <code className="font-mono">metadata/local-unsupported.json</code>：
              </p>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {meta.reports.localUnsupported.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {row.source}
                      </span>
                      <span className="mx-2 text-slate-300 dark:text-slate-700">→</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {row.target}
                      </span>
                    </div>
                    <code className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-800 dark:text-amber-300">
                      {row.rule}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'binary' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50/70 p-3 text-xs text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  以下规则集在上游只有编译后的 <code className="font-mono">.srs</code>
                  ，没有对应的 JSON 源文件，因此仅保留在 <code className="font-mono">rules/sing-box/</code> 中。
                </p>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {meta.reports.binaryOnly.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectById(name);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {name}
                    </span>
                    <span className="rounded bg-orange-500/15 px-2 py-0.5 font-mono text-[11px] font-medium text-orange-700 dark:text-orange-300">
                      rules/sing-box/{name}.srs
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
