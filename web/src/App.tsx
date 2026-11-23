import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Filter,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BasketDrawer } from './components/BasketDrawer';
import { ClientWorkbench } from './components/ClientWorkbench';
import { Header } from './components/Header';
import { ReportModal } from './components/ReportModal';
import { RuleDrawer } from './components/RuleDrawer';
import { RuleRow } from './components/RuleRow';
import {
  buildRawUrl,
  buildSingleSnippet,
  formatNumber,
  isSupportedByTarget,
  resolveArtifact,
} from './lib/clients';
import type {
  BasketEntry,
  CatalogData,
  MirrorId,
  OriginType,
  RuleItem,
  SingBoxFormat,
  SortMode,
  TargetId,
} from './types';

const PAGE_SIZE = 60;
const STORAGE_KEY = 'micat-rule-web:v1';

interface PersistedState {
  target?: TargetId;
  singBoxFormat?: SingBoxFormat;
  policy?: string;
  mirror?: MirrorId;
  customMirrorBase?: string;
  basket?: BasketEntry[];
  theme?: 'light' | 'dark';
}

function readPersisted(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedState) : {};
  } catch {
    return {};
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  }
}

export default function App() {
  const initial = useMemo(() => readPersisted(), []);

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (initial.theme === 'light' || initial.theme === 'dark') return initial.theme;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  const [target, setTarget] = useState<TargetId>(() => {
    const param = new URLSearchParams(window.location.search).get('client');
    const valid: TargetId[] = [
      'surge',
      'loon',
      'shadowrocket',
      'mihomo',
      'quantumult-x',
      'sing-box',
    ];
    if (param && valid.includes(param as TargetId)) return param as TargetId;
    return initial.target ?? 'surge';
  });

  const [singBoxFormat, setSingBoxFormat] = useState<SingBoxFormat>(
    initial.singBoxFormat ?? 'srs',
  );
  const [policy, setPolicy] = useState<string>(initial.policy ?? 'PROXY');
  const [mirror, setMirror] = useState<MirrorId>(initial.mirror ?? 'github');
  const [customMirrorBase, setCustomMirrorBase] = useState<string>(
    initial.customMirrorBase ?? '',
  );
  const [basket, setBasket] = useState<BasketEntry[]>(initial.basket ?? []);

  const [query, setQuery] = useState<string>(
    () => new URLSearchParams(window.location.search).get('q') ?? '',
  );
  const [originFilter, setOriginFilter] = useState<OriginType | 'all'>('all');
  const [onlySupported, setOnlySupported] = useState(false);
  const [onlyCompatNotice, setOnlyCompatNotice] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('recommended');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [inspectedId, setInspectedId] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('rule'),
  );
  const [basketOpen, setBasketOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync dark class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist user preferences
  useEffect(() => {
    const payload: PersistedState = {
      target,
      singBoxFormat,
      policy,
      mirror,
      customMirrorBase,
      basket,
      theme,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [target, singBoxFormat, policy, mirror, customMirrorBase, basket, theme]);

  // Load catalog JSON
  useEffect(() => {
    let active = true;
    fetch('./data/catalog.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CatalogData>;
      })
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : '无法加载规则目录数据',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Keyboard shortcuts: '/' focuses search, 'Escape' closes modals/drawers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectedId) setInspectedId(null);
        else if (basketOpen) setBasketOpen(false);
        else if (reportOpen) setReportOpen(false);
        return;
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedId, basketOpen, reportOpen]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, originFilter, onlySupported, onlyCompatNotice, sortMode, target]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2000);
  }, []);

  const itemsById = useMemo(() => {
    const map = new Map<string, RuleItem>();
    if (catalog) {
      for (const item of catalog.items) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [catalog]);

  const basketIdSet = useMemo(
    () => new Set(basket.map((b) => b.id)),
    [basket],
  );

  const filteredItems = useMemo(() => {
    if (!catalog) return [];
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const list = catalog.items.filter((item) => {
      if (originFilter !== 'all' && item.origin !== originFilter) return false;
      if (onlySupported && !isSupportedByTarget(item, target)) return false;
      if (onlyCompatNotice) {
        const hasNotice =
          (item.skippedDomainRegex ?? 0) > 0 ||
          (item.unsupportedRules?.length ?? 0) > 0 ||
          Boolean(item.binaryOnly) ||
          Boolean(item.companion);
        if (!hasNotice) return false;
      }
      if (tokens.length > 0) {
        const haystack =
          `${item.id} ${item.name} ${item.source ?? ''} ${item.origin}`.toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    if (sortMode === 'recommended') {
      return list;
    }

    const sorted = [...list];
    if (sortMode === 'name-asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === 'rules-desc') {
      sorted.sort((a, b) => (b.rules ?? -1) - (a.rules ?? -1));
    } else if (sortMode === 'size-desc') {
      sorted.sort((a, b) => {
        const sa = resolveArtifact(a, target, singBoxFormat)?.size ?? -1;
        const sb = resolveArtifact(b, target, singBoxFormat)?.size ?? -1;
        return sb - sa;
      });
    }
    return sorted;
  }, [
    catalog,
    query,
    originFilter,
    onlySupported,
    onlyCompatNotice,
    sortMode,
    target,
    singBoxFormat,
  ]);

  const handleCopyText = useCallback(
    async (text: string, label: string, key?: string) => {
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast(`已复制 ${label}`);
        if (key) {
          setCopiedKey(key);
          window.setTimeout(() => {
            setCopiedKey((cur) => (cur === key ? null : cur));
          }, 1500);
        }
      } else {
        showToast('复制失败，请手动选中复制');
      }
    },
    [showToast],
  );

  const handleCopySnippet = useCallback(
    (item: RuleItem) => {
      const companion =
        target === 'surge' && item.companion
          ? itemsById.get(item.companion)
          : undefined;
      const snippet = buildSingleSnippet(
        item,
        target,
        policy,
        mirror,
        customMirrorBase,
        singBoxFormat,
        companion,
      );
      void handleCopyText(snippet, `${item.name} 配置片段`, `snippet:${item.id}`);
    },
    [
      target,
      policy,
      mirror,
      customMirrorBase,
      singBoxFormat,
      itemsById,
      handleCopyText,
    ],
  );

  const handleCopyUrl = useCallback(
    (item: RuleItem) => {
      const artifact = resolveArtifact(item, target, singBoxFormat);
      if (!artifact) return;
      const url = buildRawUrl(artifact.repoPath, mirror, customMirrorBase);
      void handleCopyText(url, `${item.name} 订阅链接`, `url:${item.id}`);
    },
    [target, singBoxFormat, mirror, customMirrorBase, handleCopyText],
  );

  const handleToggleBasket = useCallback((id: string) => {
    setBasket((prev) => {
      if (prev.some((e) => e.id === id)) {
        return prev.filter((e) => e.id !== id);
      }
      return [...prev, { id }];
    });
  }, []);

  const handleUpdateBasketPolicy = useCallback((id: string, nextPolicy: string) => {
    setBasket((prev) =>
      prev.map((e) => (e.id === id ? { ...e, policy: nextPolicy } : e)),
    );
  }, []);

  const handleAddAllLocal = useCallback(() => {
    if (!catalog) return;
    setBasket((prev) => {
      const existing = new Set(prev.map((e) => e.id));
      const additions = catalog.items
        .filter((item) => item.origin === 'local' && !existing.has(item.id))
        .map((item) => ({ id: item.id }));
      return [...prev, ...additions];
    });
    showToast('已加入全部本地精选规则');
  }, [catalog, showToast]);

  const inspectedItem = inspectedId ? (itemsById.get(inspectedId) ?? null) : null;
  const inspectedCompanion =
    inspectedItem?.companion ? itemsById.get(inspectedItem.companion) : undefined;

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-500/30 dark:bg-slate-900">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            规则目录加载失败
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {loadError}。请先运行 <code className="font-mono">npm run catalog</code> 生成目录索引。
          </p>
        </div>
      </div>
    );
  }

  if (!catalog) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
        <p className="text-sm">正在加载 MiCat-S/Rule 规则目录...</p>
      </div>
    );
  }

  const { meta } = catalog;
  const visibleItems = filteredItems.slice(0, visibleCount);
  const remainingCount = filteredItems.length - visibleItems.length;

  const originTabs: Array<{ id: OriginType | 'all'; label: string; count: number }> = [
    { id: 'all', label: '全部', count: meta.stats.totalRuleSets },
    { id: 'local', label: '本地精选', count: meta.stats.localCount },
    { id: 'no-convert', label: '原生保留', count: meta.stats.noConvertCount },
    { id: 'upstream-site', label: '域名 Site', count: meta.stats.upstreamSiteCount },
    { id: 'upstream-ip', label: 'IP 段', count: meta.stats.upstreamIpCount },
  ];

  return (
    <div className="min-h-screen pb-16">
      <Header
        meta={meta}
        basketCount={basket.length}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenBasket={() => setBasketOpen(true)}
        onOpenReport={() => setReportOpen(true)}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        <ClientWorkbench
          meta={meta}
          target={target}
          singBoxFormat={singBoxFormat}
          policy={policy}
          mirror={mirror}
          customMirrorBase={customMirrorBase}
          onChangeTarget={setTarget}
          onChangeSingBoxFormat={setSingBoxFormat}
          onChangePolicy={setPolicy}
          onChangeMirror={setMirror}
          onChangeCustomMirrorBase={setCustomMirrorBase}
          onQuickFilterOrigin={(origin) => setOriginFilter(origin)}
          onOpenReport={() => setReportOpen(true)}
        />

        {/* Search & Filter Toolbar */}
        <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索 2,300+ 规则集，例如：claude、google、openai、bank、ip-cn、ads..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-16 pl-10 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:bg-slate-900"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label="清空搜索"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-400 sm:inline-block dark:border-slate-700 dark:bg-slate-900">
                  /
                </kbd>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 dark:border-slate-700/80 dark:bg-slate-950/70">
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="bg-transparent text-xs font-medium text-slate-700 outline-none dark:text-slate-200"
                  aria-label="排序方式"
                >
                  <option value="recommended">推荐排序（本地优先）</option>
                  <option value="name-asc">名称 A → Z</option>
                  <option value="rules-desc">规则条数由多到少</option>
                  <option value="size-desc">文件体积由大到小</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setOnlySupported((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                  onlySupported
                    ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-300'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-300'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span>仅当前可用</span>
              </button>

              <button
                type="button"
                onClick={() => setOnlyCompatNotice((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                  onlyCompatNotice
                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-white dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>含兼容提示</span>
              </button>
            </div>
          </div>

          {/* Origin category tabs + match summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              {originTabs.map((t) => {
                const active = originFilter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOriginFilter(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        active
                          ? 'opacity-80'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {formatNumber(t.count)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                匹配{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {formatNumber(filteredItems.length)}
                </strong>{' '}
                / {formatNumber(meta.stats.totalRuleSets)}
              </span>
              {originFilter === 'local' && (
                <button
                  type="button"
                  onClick={handleAddAllLocal}
                  className="inline-flex items-center gap-1 font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  全部加入批量
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Rule list */}
        <section className="space-y-2">
          {visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                没有找到匹配的规则集
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                试试放宽关键词、切换来源标签或关闭过滤条件
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOriginFilter('all');
                  setOnlySupported(false);
                  setOnlyCompatNotice(false);
                }}
                className="mt-4 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
              >
                重置所有筛选
              </button>
            </div>
          ) : (
            <>
              {visibleItems.map((item) => (
                <RuleRow
                  key={item.id}
                  item={item}
                  target={target}
                  singBoxFormat={singBoxFormat}
                  inBasket={basketIdSet.has(item.id)}
                  copiedKey={copiedKey}
                  onToggleBasket={handleToggleBasket}
                  onCopySnippet={handleCopySnippet}
                  onCopyUrl={handleCopyUrl}
                  onInspect={(it) => setInspectedId(it.id)}
                />
              ))}

              {remainingCount > 0 && (
                <div className="flex flex-col items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-sky-300 hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500/40 dark:hover:text-sky-300"
                  >
                    <span>
                      加载更多（剩余 {formatNumber(remainingCount)} 个规则集）
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Drawers & Modals */}
      <RuleDrawer
        item={inspectedItem}
        companionItem={inspectedCompanion}
        initialTarget={target}
        singBoxFormat={singBoxFormat}
        policy={policy}
        mirror={mirror}
        customMirrorBase={customMirrorBase}
        inBasket={inspectedItem ? basketIdSet.has(inspectedItem.id) : false}
        onClose={() => setInspectedId(null)}
        onToggleBasket={handleToggleBasket}
        onSelectCompanion={(comp) => setInspectedId(comp.id)}
        onCopyText={(text, label) => void handleCopyText(text, label)}
      />

      <BasketDrawer
        open={basketOpen}
        entries={basket}
        itemsById={itemsById}
        target={target}
        singBoxFormat={singBoxFormat}
        defaultPolicy={policy}
        mirror={mirror}
        customMirrorBase={customMirrorBase}
        onClose={() => setBasketOpen(false)}
        onUpdatePolicy={handleUpdateBasketPolicy}
        onRemove={(id) =>
          setBasket((prev) => prev.filter((e) => e.id !== id))
        }
        onClear={() => setBasket([])}
        onAddAllLocal={handleAddAllLocal}
        onCopyText={(text, label) => void handleCopyText(text, label)}
      />

      <ReportModal
        open={reportOpen}
        meta={meta}
        onClose={() => setReportOpen(false)}
        onInspectById={(id) => setInspectedId(id)}
      />

      {/* Floating Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 dark:bg-slate-100 dark:text-slate-950">
            <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
