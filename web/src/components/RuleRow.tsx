import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Eye,
  Link2,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  CLIENTS,
  formatBytes,
  formatNumber,
  isSupportedByTarget,
  resolveArtifact,
} from '../lib/clients';
import type { RuleItem, SingBoxFormat, TargetId } from '../types';

interface RuleRowProps {
  item: RuleItem;
  target: TargetId;
  singBoxFormat: SingBoxFormat;
  inBasket: boolean;
  copiedKey: string | null;
  onToggleBasket: (id: string) => void;
  onCopySnippet: (item: RuleItem) => void;
  onCopyUrl: (item: RuleItem) => void;
  onInspect: (item: RuleItem) => void;
}

const ORIGIN_BADGE: Record<
  RuleItem['origin'],
  { label: string; className: string }
> = {
  local: {
    label: '本地精选',
    className:
      'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300',
  },
  'no-convert': {
    label: '原生保留',
    className:
      'bg-violet-500/10 text-violet-700 ring-1 ring-violet-500/25 dark:text-violet-300',
  },
  'upstream-site': {
    label: 'Site',
    className:
      'bg-sky-500/10 text-sky-700 ring-1 ring-sky-500/20 dark:text-sky-300',
  },
  'upstream-ip': {
    label: 'IP',
    className:
      'bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300',
  },
};

export function RuleRow({
  item,
  target,
  singBoxFormat,
  inBasket,
  copiedKey,
  onToggleBasket,
  onCopySnippet,
  onCopyUrl,
  onInspect,
}: RuleRowProps) {
  const artifact = resolveArtifact(item, target, singBoxFormat);
  const supported = artifact !== null;
  const originBadge = ORIGIN_BADGE[item.origin];
  const snippetCopied = copiedKey === `snippet:${item.id}`;
  const urlCopied = copiedKey === `url:${item.id}`;

  const showRegexWarn =
    (item.skippedDomainRegex ?? 0) > 0 &&
    ['surge', 'loon', 'shadowrocket', 'quantumult-x'].includes(target);

  const showAsnWarn =
    (item.unsupportedRules?.length ?? 0) > 0 && target === 'sing-box';

  return (
    <div
      className={`group relative flex flex-col gap-3 rounded-xl border px-3.5 py-3 transition sm:flex-row sm:items-center sm:justify-between ${
        inBasket
          ? 'border-sky-400/80 bg-sky-50/40 dark:border-sky-500/50 dark:bg-sky-500/8'
          : 'border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-xs dark:border-slate-800/90 dark:bg-slate-900/85 dark:hover:border-slate-700'
      }`}
    >
      {/* Left: checkbox + name + tags */}
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleBasket(item.id)}
          disabled={!supported}
          title={
            !supported
              ? '当前客户端无可用产物'
              : inBasket
                ? '从批量导出篮子移除'
                : '加入批量导出篮子'
          }
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
            !supported
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-700'
              : inBasket
                ? 'border-sky-500 bg-sky-500 text-white dark:bg-sky-400 dark:text-slate-950'
                : 'border-slate-300 bg-white text-transparent hover:border-sky-400 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-sky-500'
          }`}
        >
          {inBasket ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : <Plus className="h-3 w-3" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="truncate text-left font-mono text-sm font-semibold text-slate-900 transition hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-400"
            >
              {item.name}
            </button>

            <span
              className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${originBadge.className}`}
            >
              {originBadge.label}
            </span>

            {item.companion && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-violet-500/20 dark:text-violet-300"
                title="包含对应的 source/no-convert 原生规则"
              >
                <Sparkles className="h-3 w-3" />
                含原生伴随规则
              </span>
            )}

            {item.binaryOnly && (
              <span className="inline-flex items-center rounded-md bg-orange-500/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-orange-700 ring-1 ring-orange-500/25 dark:text-orange-300">
                仅 .srs
              </span>
            )}

            {showRegexWarn && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300"
                title={`该规则集包含 ${item.skippedDomainRegex} 条 domain_regex，当前客户端产物已省略`}
              >
                <AlertCircle className="h-3 w-3" />
                略 {item.skippedDomainRegex} 条正则
              </span>
            )}

            {showAsnWarn && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300"
                title={`sing-box 源规则不支持 IP-ASN，已省略 ${item.unsupportedRules?.length} 条`}
              >
                <AlertCircle className="h-3 w-3" />
                略 {item.unsupportedRules?.length} 条 ASN
              </span>
            )}

            {!supported && (
              <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                当前客户端不可用
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono">
              {item.rules !== null ? `${formatNumber(item.rules)} 条规则` : '二进制规则集'}
            </span>
            {artifact && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono">{formatBytes(artifact.size)}</span>
                {target === 'sing-box' && (
                  <span className="rounded bg-slate-100 px-1 py-0.2 font-mono text-[10px] uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {artifact.isBinary ? 'SRS' : 'JSON'}
                  </span>
                )}
              </>
            )}
            {item.source && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  source/{item.source}
                </span>
              </>
            )}

            {/* 6-client availability mini pills */}
            <div className="hidden items-center gap-1 md:flex" title="各客户端支持情况">
              <span className="mr-0.5 text-slate-300 dark:text-slate-700">·</span>
              {CLIENTS.map((c) => {
                const ok = isSupportedByTarget(item, c.id);
                return (
                  <span
                    key={c.id}
                    className={`rounded px-1 py-0.2 text-[10px] font-medium ${
                      ok
                        ? c.id === target
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        : 'bg-transparent text-slate-300 line-through dark:text-slate-700'
                    }`}
                  >
                    {c.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right: action buttons */}
      <div className="flex shrink-0 items-center gap-1.5 sm:ml-2">
        <button
          type="button"
          onClick={() => onCopySnippet(item)}
          disabled={!supported}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
            !supported
              ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800/60 dark:text-slate-600'
              : snippetCopied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
          }`}
          title="复制适配当前客户端的配置片段"
        >
          {snippetCopied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Code2 className="h-3.5 w-3.5" />
          )}
          <span>{snippetCopied ? '已复制' : '复制配置'}</span>
        </button>

        <button
          type="button"
          onClick={() => onCopyUrl(item)}
          disabled={!supported}
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
            !supported
              ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-700'
              : urlCopied
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800'
          }`}
          title="复制 Raw 订阅链接"
        >
          {urlCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{urlCopied ? '已复制' : '链接'}</span>
        </button>

        <button
          type="button"
          onClick={() => onInspect(item)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-sky-300 hover:bg-sky-50/50 hover:text-sky-700 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/40 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
          title="在线预览规则内容与全客户端格式"
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">预览</span>
        </button>
      </div>

      {/* Subtle quick-copy badge on hover (accessible fallback) */}
      <span className="sr-only">
        <Copy />
      </span>
    </div>
  );
}
