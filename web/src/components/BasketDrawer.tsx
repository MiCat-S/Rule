import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLIENT_MAP,
  buildBatchSnippet,
  isSupportedByTarget,
} from '../lib/clients';
import type {
  BasketEntry,
  MirrorId,
  RuleItem,
  SingBoxFormat,
  TargetId,
} from '../types';

interface BasketDrawerProps {
  open: boolean;
  entries: BasketEntry[];
  itemsById: Map<string, RuleItem>;
  target: TargetId;
  singBoxFormat: SingBoxFormat;
  defaultPolicy: string;
  mirror: MirrorId;
  customMirrorBase: string;
  onClose: () => void;
  onUpdatePolicy: (id: string, policy: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onAddAllLocal: () => void;
  onCopyText: (text: string, label: string) => void;
}

export function BasketDrawer({
  open,
  entries,
  itemsById,
  target,
  singBoxFormat,
  defaultPolicy,
  mirror,
  customMirrorBase,
  onClose,
  onUpdatePolicy,
  onRemove,
  onClear,
  onAddAllLocal,
  onCopyText,
}: BasketDrawerProps) {
  const [includeCompanions, setIncludeCompanions] = useState(true);
  const [copied, setCopied] = useState(false);

  const batch = useMemo(
    () =>
      buildBatchSnippet(
        entries,
        itemsById,
        target,
        defaultPolicy,
        mirror,
        customMirrorBase,
        singBoxFormat,
        includeCompanions,
      ),
    [
      entries,
      itemsById,
      target,
      defaultPolicy,
      mirror,
      customMirrorBase,
      singBoxFormat,
      includeCompanions,
    ],
  );

  if (!open) return null;

  const clientSpec = CLIENT_MAP[target];

  const handleCopy = () => {
    onCopyText(batch.code, `${clientSpec.label} 合并配置`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([batch.code + '\n'], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `micat-rules-${target}.${clientSpec.configExt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                批量导出配置（{entries.length}）
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                当前输出目标：{clientSpec.label} · 可为单条规则覆写独立策略名
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="关闭批量导出"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 py-14 text-center dark:border-slate-800">
              <ShoppingBag className="h-8 w-8 text-slate-300 dark:text-slate-700" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  还没有选中规则集
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  在列表中勾选需要的规则集，即可一次性生成完整配置片段
                </p>
              </div>
              <button
                type="button"
                onClick={onAddAllLocal}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-sky-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                一键加入全部本地精选规则
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onAddAllLocal}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Sparkles className="h-3 w-3 text-emerald-500" />
                    追加全部本地规则
                  </button>
                  {target === 'surge' && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={includeCompanions}
                        onChange={(e) => setIncludeCompanions(e.target.checked)}
                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      自动附带原生伴随规则
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空列表
                </button>
              </div>

              {/* Selected items list */}
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-900">
                {entries.map((entry) => {
                  const item = itemsById.get(entry.id);
                  if (!item) return null;
                  const supported = isSupportedByTarget(item, target);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {item.name}
                          </span>
                          {!supported && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                              {clientSpec.shortLabel} 跳过
                            </span>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={entry.policy ?? ''}
                        onChange={(e) => onUpdatePolicy(entry.id, e.target.value)}
                        placeholder={defaultPolicy || 'PROXY'}
                        className="h-7 w-28 rounded-md border border-slate-200 bg-slate-50 px-2 font-mono text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        title="留空则使用全局默认策略"
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(entry.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                        aria-label={`移除 ${item.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {batch.skippedIds.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  以下 {batch.skippedIds.length} 项在 {clientSpec.label}{' '}
                  中无可用产物，导出时已自动跳过：{batch.skippedIds.join('、')}
                </div>
              )}

              {/* Combined output preview */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-xs">
                  <span className="font-mono text-slate-300">
                    {clientSpec.label} 合并输出（{batch.includedCount} 条订阅）
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={batch.includedCount === 0}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
                    >
                      <Download className="h-3 w-3" />
                      下载
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={batch.includedCount === 0}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-40"
                    >
                      {copied ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copied ? '已复制' : '一键复制'}
                    </button>
                  </div>
                </div>
                <pre className="max-h-96 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-sky-100">
                  <code>{batch.code}</code>
                </pre>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
