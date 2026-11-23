import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileWarning,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CLIENTS,
  buildGithubBlobUrl,
  buildRawUrl,
  buildSingleSnippet,
  formatBytes,
  formatNumber,
  resolveArtifact,
} from '../lib/clients';
import type { MirrorId, RuleItem, SingBoxFormat, TargetId } from '../types';

interface RuleDrawerProps {
  item: RuleItem | null;
  companionItem?: RuleItem;
  initialTarget: TargetId;
  singBoxFormat: SingBoxFormat;
  policy: string;
  mirror: MirrorId;
  customMirrorBase: string;
  inBasket: boolean;
  onClose: () => void;
  onToggleBasket: (id: string) => void;
  onSelectCompanion: (item: RuleItem) => void;
  onCopyText: (text: string, label: string) => void;
}

const RULE_TYPE_REGEX =
  /^(DOMAIN-SUFFIX|DOMAIN-KEYWORD|DOMAIN-REGEX|DOMAIN|IP-CIDR6|IP-CIDR|IP-ASN|DEST-PORT|PROCESS-NAME|USER-AGENT|host-suffix|host-keyword|host|ip6-cidr|ip-cidr|ip-asn),/i;

function classifyRuleLine(line: string): { kind: string | null; colorClass: string } {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
    return { kind: null, colorClass: 'text-slate-400 dark:text-slate-500 italic' };
  }
  const mihomoMatch = trimmed.match(/^-\s+['"]?([A-Za-z0-9-]+),/);
  const directMatch = trimmed.match(RULE_TYPE_REGEX);
  const rawKind = (mihomoMatch?.[1] ?? directMatch?.[1] ?? '').toUpperCase();
  if (!rawKind) {
    return { kind: null, colorClass: 'text-slate-700 dark:text-slate-200' };
  }
  if (rawKind.includes('REGEX')) {
    return { kind: rawKind, colorClass: 'text-rose-600 dark:text-rose-400' };
  }
  if (rawKind.includes('IP') || rawKind.includes('ASN')) {
    return { kind: rawKind, colorClass: 'text-amber-600 dark:text-amber-400' };
  }
  if (rawKind.includes('PROCESS') || rawKind.includes('PORT')) {
    return { kind: rawKind, colorClass: 'text-violet-600 dark:text-violet-400' };
  }
  return { kind: rawKind, colorClass: 'text-sky-700 dark:text-sky-300' };
}

export function RuleDrawer({
  item,
  companionItem,
  initialTarget,
  singBoxFormat,
  policy,
  mirror,
  customMirrorBase,
  inBasket,
  onClose,
  onToggleBasket,
  onSelectCompanion,
  onCopyText,
}: RuleDrawerProps) {
  const [drawerTarget, setDrawerTarget] = useState<TargetId>(initialTarget);
  const [drawerSingBoxFmt, setDrawerSingBoxFmt] =
    useState<SingBoxFormat>(singBoxFormat);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lineFilter, setLineFilter] = useState('');
  const [visibleLines, setVisibleLines] = useState(300);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setLineFilter('');
    setVisibleLines(300);
    if (item.origin === 'no-convert') {
      setDrawerTarget('surge');
    } else if (item.binaryOnly) {
      setDrawerTarget('sing-box');
      setDrawerSingBoxFmt('srs');
    } else if (resolveArtifact(item, initialTarget, singBoxFormat)) {
      setDrawerTarget(initialTarget);
      setDrawerSingBoxFmt(singBoxFormat);
    } else {
      const fallback = CLIENTS.find((c) => resolveArtifact(item, c.id, 'json'));
      setDrawerTarget(fallback?.id ?? 'mihomo');
      setDrawerSingBoxFmt('json');
    }
  }, [item, initialTarget, singBoxFormat]);

  const artifact = useMemo(() => {
    if (!item) return null;
    return resolveArtifact(item, drawerTarget, drawerSingBoxFmt);
  }, [item, drawerTarget, drawerSingBoxFmt]);

  useEffect(() => {
    if (!item || !artifact) {
      setContent(null);
      setError(null);
      setLoading(false);
      return;
    }
    if (artifact.isBinary) {
      setContent(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setContent(null);

    const fetchUrls: string[] = [];
    if (import.meta.env.DEV) {
      fetchUrls.push(`/repo-raw/${artifact.repoPath}`);
    }
    const preferred = buildRawUrl(artifact.repoPath, mirror, customMirrorBase);
    const githubRaw = buildRawUrl(artifact.repoPath, 'github', '');
    const jsdelivr = buildRawUrl(artifact.repoPath, 'jsdelivr', '');
    for (const u of [preferred, jsdelivr, githubRaw]) {
      if (!fetchUrls.includes(u)) fetchUrls.push(u);
    }

    (async () => {
      let lastErr = '加载失败';
      for (const url of fetchUrls) {
        try {
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) {
            lastErr = `HTTP ${res.status}`;
            continue;
          }
          const text = await res.text();
          if (!controller.signal.aborted) {
            setContent(text);
            setLoading(false);
          }
          return;
        } catch (err) {
          if (controller.signal.aborted) return;
          lastErr = err instanceof Error ? err.message : '网络错误';
        }
      }
      if (!controller.signal.aborted) {
        setError(`无法拉取规则内容 (${lastErr})，请检查网络或切换镜像源。`);
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [item, artifact, mirror, customMirrorBase]);

  const parsedLines = useMemo(() => {
    if (!content) return { lines: [] as string[], summary: [] as Array<[string, number]> };
    const allLines = content.split(/\r?\n/);
    if (allLines.length > 0 && allLines[allLines.length - 1] === '') {
      allLines.pop();
    }
    const counts = new Map<string, number>();
    for (const line of allLines) {
      const { kind } = classifyRuleLine(line);
      if (kind) {
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
      }
    }
    const summary = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    return { lines: allLines, summary };
  }, [content]);

  const filteredLines = useMemo(() => {
    const q = lineFilter.trim().toLowerCase();
    if (!q) {
      return parsedLines.lines.map((text, idx) => ({ num: idx + 1, text }));
    }
    const matched: Array<{ num: number; text: string }> = [];
    for (let i = 0; i < parsedLines.lines.length; i++) {
      const text = parsedLines.lines[i];
      if (text.toLowerCase().includes(q)) {
        matched.push({ num: i + 1, text });
      }
    }
    return matched;
  }, [parsedLines.lines, lineFilter]);

  if (!item) return null;

  const snippet = buildSingleSnippet(
    item,
    drawerTarget,
    policy,
    mirror,
    customMirrorBase,
    drawerSingBoxFmt,
    drawerTarget === 'surge' ? companionItem : undefined,
  );
  const rawUrl = artifact
    ? buildRawUrl(artifact.repoPath, mirror, customMirrorBase)
    : '';
  const githubBlob = artifact ? buildGithubBlobUrl(artifact.repoPath) : '';

  const triggerCopy = (text: string, id: string, label: string) => {
    onCopyText(text, label);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-mono text-lg font-bold text-slate-900 dark:text-white">
                {item.name}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.rules !== null
                  ? `${formatNumber(item.rules)} 条规则`
                  : '仅二进制 .srs'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {item.source && <span className="font-mono">source/{item.source}</span>}
              {artifact && (
                <>
                  {item.source && <span>·</span>}
                  <span className="font-mono">{artifact.repoPath}</span>
                  <span>·</span>
                  <span className="font-mono">{formatBytes(artifact.size)}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleBasket(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                inBasket
                  ? 'bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {inBasket ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{inBasket ? '已在篮子' : '加入批量'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="关闭预览"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Client Tabs inside Drawer */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                客户端格式切换
              </span>
              {drawerTarget === 'sing-box' &&
                item.sizes['sing-box-srs'] !== undefined &&
                item.sizes['sing-box-json'] !== undefined && (
                  <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setDrawerSingBoxFmt('srs')}
                      className={`rounded px-2 py-0.5 font-mono ${
                        drawerSingBoxFmt === 'srs'
                          ? 'bg-white font-semibold text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      .srs ({formatBytes(item.sizes['sing-box-srs'])})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerSingBoxFmt('json')}
                      className={`rounded px-2 py-0.5 font-mono ${
                        drawerSingBoxFmt === 'json'
                          ? 'bg-white font-semibold text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      .json ({formatBytes(item.sizes['sing-box-json'])})
                    </button>
                  </div>
                )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {CLIENTS.map((c) => {
                const avail = resolveArtifact(item, c.id, drawerSingBoxFmt);
                const active = drawerTarget === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDrawerTarget(c.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-center text-xs font-medium transition ${
                      active
                        ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-300'
                        : avail
                          ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                          : 'border-dashed border-slate-200 bg-slate-50/50 text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-600'
                    }`}
                  >
                    <div>{c.shortLabel}</div>
                    <div className="mt-0.5 font-mono text-[10px] opacity-75">
                      {avail ? formatBytes(avail.size) : '不支持'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Companion Native Rule Callout */}
          {companionItem && (
            <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 text-xs dark:border-violet-500/30 dark:bg-violet-500/10">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-violet-800 dark:text-violet-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>包含原生伴随规则：{companionItem.nativePath}</span>
                  </div>
                  <p className="text-violet-700/90 dark:text-violet-200/80">
                    包含 {companionItem.rules} 条 Surge 原生规则（如 DEST-PORT /
                    PROCESS-NAME）。在 Surge 模式下，下方配置片段已自动合并两条
                    RULE-SET。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCompanion(companionItem)}
                  className="shrink-0 rounded-lg border border-violet-300 bg-white px-2.5 py-1 font-medium text-violet-700 hover:bg-violet-100 dark:border-violet-400/30 dark:bg-violet-950/60 dark:text-violet-200"
                >
                  查看原生规则
                </button>
              </div>
            </div>
          )}

          {/* Compatibility Warnings */}
          {((item.skippedDomainRegex ?? 0) > 0 ||
            (item.unsupportedRules?.length ?? 0) > 0 ||
            item.binaryOnly) && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>转换兼容说明</span>
              </div>
              {(item.skippedDomainRegex ?? 0) > 0 && (
                <p>
                  • 包含 <strong>{item.skippedDomainRegex}</strong> 条{' '}
                  <code className="rounded bg-amber-500/15 px-1">domain_regex</code>
                  ：Mihomo 保留为 <code className="rounded bg-amber-500/15 px-1">DOMAIN-REGEX</code>
                  ，sing-box 保留上游原文件，Surge / Loon / Shadowrocket /
                  Quantumult X 产物已省略。
                </p>
              )}
              {item.binaryOnly && (
                <p>
                  • 上游仅提供编译后的 <code className="rounded bg-amber-500/15 px-1">.srs</code>{' '}
                  二进制规则集，没有 JSON 源文件，因此仅支持 sing-box。
                </p>
              )}
              {item.unsupportedRules && item.unsupportedRules.length > 0 && (
                <div>
                  <p>
                    • sing-box 源规则不支持 <code className="rounded bg-amber-500/15 px-1">IP-ASN</code>，以下条目在 sing-box 中已省略：
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {item.unsupportedRules.map((u, idx) => (
                      <code
                        key={idx}
                        className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px]"
                      >
                        {u.rule}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Ready-to-use Config Snippet */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2">
              <span className="flex items-center gap-1.5 font-mono text-xs text-slate-300">
                <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                订阅配置片段（策略：{policy.trim() || 'PROXY'}）
              </span>
              <div className="flex items-center gap-1.5">
                {rawUrl && (
                  <button
                    type="button"
                    onClick={() => triggerCopy(rawUrl, 'raw', 'Raw 链接')}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
                  >
                    {copiedId === 'raw' ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedId === 'raw' ? '已复制链接' : '复制 Raw 链接'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => triggerCopy(snippet, 'snippet', '配置片段')}
                  className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  {copiedId === 'snippet' ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedId === 'snippet' ? '已复制' : '复制配置'}</span>
                </button>
              </div>
            </div>
            <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-sky-100">
              <code>{snippet}</code>
            </pre>
            {githubBlob && (
              <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-900/60 px-3.5 py-1.5 text-[11px] text-slate-400">
                <span className="truncate font-mono">{rawUrl}</span>
                <a
                  href={githubBlob}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 inline-flex shrink-0 items-center gap-1 text-sky-400 hover:underline"
                >
                  <span>GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>

          {/* Live File Content Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  规则内容预览
                </span>
                {content !== null && (
                  <span className="font-mono text-[11px] text-slate-400">
                    共 {formatNumber(parsedLines.lines.length)} 行
                  </span>
                )}
              </div>

              {content !== null && (
                <div className="relative w-full sm:w-60">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={lineFilter}
                    onChange={(e) => {
                      setLineFilter(e.target.value);
                      setVisibleLines(300);
                    }}
                    placeholder="文件内搜索域名 / IP..."
                    className="h-7 w-full rounded-md border border-slate-200 bg-slate-50 pr-2.5 pl-8 font-mono text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
              )}
            </div>

            {/* Rule-type summary chips */}
            {parsedLines.summary.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 dark:border-slate-800/70 dark:bg-slate-950/40">
                {parsedLines.summary.map(([kind, count]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() =>
                      setLineFilter((cur) => (cur === kind ? '' : kind))
                    }
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] transition ${
                      lineFilter.toUpperCase() === kind
                        ? 'bg-sky-500 text-white dark:text-slate-950'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-sky-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    <span>{kind}</span>
                    <span className="opacity-70">{formatNumber(count)}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Content body */}
            {!artifact ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-xs text-slate-500">
                <FileWarning className="h-7 w-7 text-slate-400" />
                <p>当前选中的客户端没有该规则集的对应产物，请切换上方客户端标签。</p>
              </div>
            ) : artifact.isBinary ? (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                <div className="rounded-full bg-slate-100 p-3 dark:bg-slate-800">
                  <Download className="h-5 w-5 text-sky-500" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    sing-box 编译二进制文件 (.srs · {formatBytes(artifact.size)})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    二进制格式无法以纯文本预览。
                    {item.sizes['sing-box-json'] !== undefined &&
                      ' 你可以切换到 .json 标签查看明文内容，或直接下载 .srs 文件。'}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {item.sizes['sing-box-json'] !== undefined && (
                    <button
                      type="button"
                      onClick={() => setDrawerSingBoxFmt('json')}
                      className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
                    >
                      切换到 .json 查看源码
                    </button>
                  )}
                  <a
                    href={rawUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下载 .srs 文件
                  </a>
                </div>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                <span>正在加载规则内容...</span>
              </div>
            ) : error ? (
              <div className="p-6 text-center text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            ) : (
              <div className="max-h-[460px] overflow-auto font-mono text-xs">
                {filteredLines.length === 0 ? (
                  <div className="py-10 text-center text-slate-400">
                    未匹配到包含 "{lineFilter}" 的行
                  </div>
                ) : (
                  <>
                    <table className="w-full border-collapse">
                      <tbody>
                        {filteredLines.slice(0, visibleLines).map((row) => {
                          const { colorClass } = classifyRuleLine(row.text);
                          return (
                            <tr
                              key={row.num}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                            >
                              <td className="w-12 select-none border-r border-slate-100 px-2.5 py-0.5 text-right text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-600">
                                {row.num}
                              </td>
                              <td
                                className={`whitespace-pre px-3 py-0.5 ${colorClass}`}
                              >
                                {row.text}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {filteredLines.length > visibleLines && (
                      <div className="flex items-center justify-center gap-3 border-t border-slate-100 bg-slate-50 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                        <span className="text-[11px] text-slate-500">
                          已显示 {formatNumber(visibleLines)} /{' '}
                          {formatNumber(filteredLines.length)} 行
                        </span>
                        <button
                          type="button"
                          onClick={() => setVisibleLines((n) => n + 500)}
                          className="rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-sky-600 ring-1 ring-slate-200 hover:bg-sky-50 dark:bg-slate-800 dark:text-sky-400 dark:ring-slate-700"
                        >
                          再加载 500 行
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
