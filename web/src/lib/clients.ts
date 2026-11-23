import type {
  BasketEntry,
  MirrorId,
  RuleItem,
  SingBoxFormat,
  SizeKey,
  TargetId,
} from '../types';

export interface ClientSpec {
  id: TargetId;
  label: string;
  shortLabel: string;
  formatLabel: string;
  ext: string;
  description: string;
  configExt: string;
}

export const CLIENTS: ClientSpec[] = [
  {
    id: 'surge',
    label: 'Surge',
    shortLabel: 'Surge',
    formatLabel: 'Rule Set (.list)',
    ext: '.list',
    description: '不含策略名，保留 extended-matching，支持 no-convert 原生规则',
    configExt: 'conf',
  },
  {
    id: 'loon',
    label: 'Loon',
    shortLabel: 'Loon',
    formatLabel: 'Rule Set (.list)',
    ext: '.list',
    description: '不含策略名，由客户端配置指定策略',
    configExt: 'conf',
  },
  {
    id: 'shadowrocket',
    label: 'Shadowrocket',
    shortLabel: '小火箭',
    formatLabel: 'Rule Set (.list)',
    ext: '.list',
    description: '不含策略名，兼容小火箭远程规则集订阅',
    configExt: 'conf',
  },
  {
    id: 'mihomo',
    label: 'Mihomo',
    shortLabel: 'Mihomo',
    formatLabel: 'classical (.yaml)',
    ext: '.yaml',
    description: 'behavior: classical / format: yaml，完整保留 DOMAIN-REGEX',
    configExt: 'yaml',
  },
  {
    id: 'quantumult-x',
    label: 'Quantumult X',
    shortLabel: 'QX',
    formatLabel: 'filter_remote (.list)',
    ext: '.list',
    description: '使用 proxy 占位策略，通过 force-policy 覆盖',
    configExt: 'conf',
  },
  {
    id: 'sing-box',
    label: 'sing-box',
    shortLabel: 'sing-box',
    formatLabel: 'Rule Set (.srs / .json)',
    ext: '.srs',
    description: '上游提供 .srs 二进制与 .json 源规则；本地规则提供 .json',
    configExt: 'json',
  },
];

export const CLIENT_MAP: Record<TargetId, ClientSpec> = Object.fromEntries(
  CLIENTS.map((c) => [c.id, c]),
) as Record<TargetId, ClientSpec>;

export interface MirrorSpec {
  id: MirrorId;
  label: string;
  hint: string;
}

export const MIRRORS: MirrorSpec[] = [
  {
    id: 'github',
    label: 'GitHub Raw',
    hint: 'raw.githubusercontent.com',
  },
  {
    id: 'jsdelivr',
    label: 'jsDelivr CDN',
    hint: 'cdn.jsdelivr.net',
  },
  {
    id: 'ghproxy',
    label: 'gh-proxy',
    hint: 'gh-proxy.org',
  },
  {
    id: 'custom',
    label: '自定义镜像',
    hint: '填写 Raw 前缀 URL',
  },
];

export const POLICY_PRESETS = ['PROXY', 'DIRECT', 'REJECT', 'AI', 'Claude'];

export const REPO_OWNER = 'MiCat-S';
export const REPO_NAME = 'Rule';
export const REPO_BRANCH = 'main';

export function resolveArtifact(
  item: RuleItem,
  target: TargetId,
  singBoxFormat: SingBoxFormat,
): { repoPath: string; sizeKey: SizeKey; size: number; isBinary: boolean; isNative?: boolean } | null {
  if (item.origin === 'no-convert') {
    if (!item.nativePath || item.sizes.native === undefined) return null;
    // Native rules use Surge syntax; show directly for Surge (and allow viewing in inspector)
    if (target === 'surge') {
      return {
        repoPath: item.nativePath,
        sizeKey: 'native',
        size: item.sizes.native,
        isBinary: false,
        isNative: true,
      };
    }
    return null;
  }

  if (target === 'sing-box') {
    const hasSrs = item.sizes['sing-box-srs'] !== undefined;
    const hasJson = item.sizes['sing-box-json'] !== undefined;
    if (singBoxFormat === 'srs') {
      if (hasSrs) {
        return {
          repoPath: `rules/sing-box/${item.id}.srs`,
          sizeKey: 'sing-box-srs',
          size: item.sizes['sing-box-srs']!,
          isBinary: true,
        };
      }
      if (hasJson) {
        return {
          repoPath: `rules/sing-box/${item.id}.json`,
          sizeKey: 'sing-box-json',
          size: item.sizes['sing-box-json']!,
          isBinary: false,
        };
      }
      return null;
    } else {
      if (hasJson) {
        return {
          repoPath: `rules/sing-box/${item.id}.json`,
          sizeKey: 'sing-box-json',
          size: item.sizes['sing-box-json']!,
          isBinary: false,
        };
      }
      if (hasSrs) {
        return {
          repoPath: `rules/sing-box/${item.id}.srs`,
          sizeKey: 'sing-box-srs',
          size: item.sizes['sing-box-srs']!,
          isBinary: true,
        };
      }
      return null;
    }
  }

  const size = item.sizes[target];
  if (size === undefined) return null;
  const ext = target === 'mihomo' ? '.yaml' : '.list';
  return {
    repoPath: `rules/${target}/${item.id}${ext}`,
    sizeKey: target,
    size,
    isBinary: false,
  };
}

export function isSupportedByTarget(item: RuleItem, target: TargetId): boolean {
  if (item.origin === 'no-convert') {
    return target === 'surge';
  }
  if (target === 'sing-box') {
    return (
      item.sizes['sing-box-srs'] !== undefined ||
      item.sizes['sing-box-json'] !== undefined
    );
  }
  return item.sizes[target] !== undefined;
}

export function buildRawUrl(
  repoPath: string,
  mirror: MirrorId,
  customBase: string,
): string {
  const cleanPath = repoPath.replace(/^\/+/, '');
  const githubRaw = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/${cleanPath}`;
  switch (mirror) {
    case 'jsdelivr':
      return `https://cdn.jsdelivr.net/gh/${REPO_OWNER}/${REPO_NAME}@${REPO_BRANCH}/${cleanPath}`;
    case 'ghproxy':
      return `https://gh-proxy.org/${githubRaw}`;
    case 'custom': {
      const trimmed = customBase.trim().replace(/\/+$/, '');
      if (!trimmed) return githubRaw;
      return `${trimmed}/${cleanPath}`;
    }
    case 'github':
    default:
      return githubRaw;
  }
}

export function buildGithubBlobUrl(repoPath: string): string {
  return `https://github.com/${REPO_OWNER}/${REPO_NAME}/blob/${REPO_BRANCH}/${repoPath.replace(/^\/+/, '')}`;
}

export function sanitizeProviderTag(id: string): string {
  return id.replace(/[^a-zA-Z0-9._@-]/g, '-');
}

export function buildSingleSnippet(
  item: RuleItem,
  target: TargetId,
  policy: string,
  mirror: MirrorId,
  customBase: string,
  singBoxFormat: SingBoxFormat,
  companionItem?: RuleItem,
): string {
  const effectivePolicy = policy.trim() || 'PROXY';
  const artifact = resolveArtifact(item, target, singBoxFormat);
  if (!artifact) {
    if (item.origin === 'no-convert' && item.nativePath) {
      const url = buildRawUrl(item.nativePath, mirror, customBase);
      return `# 原生 Surge 语法规则，请确认 ${CLIENT_MAP[target].label} 语法兼容性\n# ${url}`;
    }
    return `# ${item.name} 当前不支持 ${CLIENT_MAP[target].label}`;
  }

  const url = buildRawUrl(artifact.repoPath, mirror, customBase);
  const tag = sanitizeProviderTag(item.id);

  switch (target) {
    case 'surge': {
      const lines = [`RULE-SET,${url},${effectivePolicy}`];
      if (companionItem?.nativePath) {
        const compUrl = buildRawUrl(companionItem.nativePath, mirror, customBase);
        lines.push(`RULE-SET,${compUrl},${effectivePolicy}`);
      }
      return lines.join('\n');
    }
    case 'loon':
    case 'shadowrocket':
      return `RULE-SET,${url},${effectivePolicy}`;
    case 'mihomo':
      return [
        'rule-providers:',
        `  ${tag}:`,
        '    type: http',
        '    behavior: classical',
        '    format: yaml',
        `    url: "${url}"`,
        `    path: ./ruleset/${tag}.yaml`,
        '    interval: 86400',
        '',
        'rules:',
        `  - RULE-SET,${tag},${effectivePolicy}`,
      ].join('\n');
    case 'quantumult-x':
      return `${url}, tag=${tag}, force-policy=${effectivePolicy}, update-interval=86400, opt-parser=false, enabled=true`;
    case 'sing-box': {
      const format = artifact.isBinary ? 'binary' : 'source';
      return JSON.stringify(
        {
          tag,
          type: 'remote',
          format,
          url,
        },
        null,
        2,
      );
    }
  }
}

export function buildBatchSnippet(
  entries: BasketEntry[],
  itemsById: Map<string, RuleItem>,
  target: TargetId,
  defaultPolicy: string,
  mirror: MirrorId,
  customBase: string,
  singBoxFormat: SingBoxFormat,
  includeCompanions: boolean,
): { code: string; includedCount: number; skippedIds: string[] } {
  const fallbackPolicy = defaultPolicy.trim() || 'PROXY';
  const resolved: Array<{
    item: RuleItem;
    policy: string;
    url: string;
    isBinary: boolean;
    tag: string;
  }> = [];
  const skippedIds: string[] = [];
  const seenPaths = new Set<string>();

  for (const entry of entries) {
    const item = itemsById.get(entry.id);
    if (!item) continue;
    const policy = (entry.policy ?? '').trim() || fallbackPolicy;
    const artifact = resolveArtifact(item, target, singBoxFormat);
    if (!artifact) {
      skippedIds.push(item.name);
      continue;
    }
    if (!seenPaths.has(artifact.repoPath)) {
      seenPaths.add(artifact.repoPath);
      resolved.push({
        item,
        policy,
        url: buildRawUrl(artifact.repoPath, mirror, customBase),
        isBinary: artifact.isBinary,
        tag: sanitizeProviderTag(item.id),
      });
    }
    if (includeCompanions && target === 'surge' && item.companion) {
      const comp = itemsById.get(item.companion);
      if (comp?.nativePath && !seenPaths.has(comp.nativePath)) {
        seenPaths.add(comp.nativePath);
        resolved.push({
          item: comp,
          policy,
          url: buildRawUrl(comp.nativePath, mirror, customBase),
          isBinary: false,
          tag: sanitizeProviderTag(comp.id),
        });
      }
    }
  }

  if (resolved.length === 0) {
    return {
      code: `# 当前所选规则在 ${CLIENT_MAP[target].label} 中无可用条目`,
      includedCount: 0,
      skippedIds,
    };
  }

  const headerComment = `# Generated from https://github.com/${REPO_OWNER}/${REPO_NAME} (${CLIENT_MAP[target].label})`;

  switch (target) {
    case 'surge':
    case 'loon':
    case 'shadowrocket': {
      const lines = [
        headerComment,
        '[Rule]',
        ...resolved.map((r) => `RULE-SET,${r.url},${r.policy}`),
      ];
      return { code: lines.join('\n'), includedCount: resolved.length, skippedIds };
    }
    case 'mihomo': {
      const providerLines = resolved.flatMap((r) => [
        `  ${r.tag}:`,
        '    type: http',
        '    behavior: classical',
        '    format: yaml',
        `    url: "${r.url}"`,
        `    path: ./ruleset/${r.tag}.yaml`,
        '    interval: 86400',
      ]);
      const ruleLines = resolved.map((r) => `  - RULE-SET,${r.tag},${r.policy}`);
      const code = [
        headerComment,
        'rule-providers:',
        ...providerLines,
        '',
        'rules:',
        ...ruleLines,
      ].join('\n');
      return { code, includedCount: resolved.length, skippedIds };
    }
    case 'quantumult-x': {
      const lines = [
        headerComment,
        '[filter_remote]',
        ...resolved.map(
          (r) =>
            `${r.url}, tag=${r.tag}, force-policy=${r.policy}, update-interval=86400, opt-parser=false, enabled=true`,
        ),
      ];
      return { code: lines.join('\n'), includedCount: resolved.length, skippedIds };
    }
    case 'sing-box': {
      // Group rules by outbound policy cleanly
      const byPolicy = new Map<string, string[]>();
      for (const r of resolved) {
        const list = byPolicy.get(r.policy) ?? [];
        list.push(r.tag);
        byPolicy.set(r.policy, list);
      }
      const doc = {
        route: {
          rule_set: resolved.map((r) => ({
            tag: r.tag,
            type: 'remote',
            format: r.isBinary ? 'binary' : 'source',
            url: r.url,
          })),
          rules: Array.from(byPolicy.entries()).map(([outbound, tags]) => ({
            rule_set: tags.length === 1 ? tags[0] : tags,
            outbound,
          })),
        },
      };
      return {
        code: JSON.stringify(doc, null, 2),
        includedCount: resolved.length,
        skippedIds,
      };
    }
  }
}

export function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes >= 10 * 1024 ? 1 : 2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('zh-CN');
}

export function formatCompactNumber(n: number): string {
  if (n >= 10000) {
    return `${(n / 10000).toFixed(1)}万`;
  }
  return n.toLocaleString('zh-CN');
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
