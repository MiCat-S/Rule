export type TargetId =
  | 'surge'
  | 'loon'
  | 'shadowrocket'
  | 'mihomo'
  | 'quantumult-x'
  | 'sing-box';

export type SingBoxFormat = 'srs' | 'json';

export type OriginType = 'local' | 'no-convert' | 'upstream-site' | 'upstream-ip';

export type MirrorId = 'github' | 'jsdelivr' | 'ghproxy' | 'custom';

export type SortMode = 'recommended' | 'name-asc' | 'rules-desc' | 'size-desc';

export type SizeKey =
  | 'surge'
  | 'loon'
  | 'shadowrocket'
  | 'mihomo'
  | 'quantumult-x'
  | 'sing-box-json'
  | 'sing-box-srs'
  | 'native';

export interface UnsupportedRuleEntry {
  target: string;
  rule: string;
}

export interface RuleItem {
  id: string;
  name: string;
  origin: OriginType;
  source?: string;
  nativePath?: string;
  companion?: string;
  rules: number | null;
  sizes: Partial<Record<SizeKey, number>>;
  skippedDomainRegex?: number;
  binaryOnly?: boolean;
  unsupportedRules?: UnsupportedRuleEntry[];
}

export interface LocalUnsupportedReportEntry {
  source: string;
  target: string;
  rule: string;
}

export interface CatalogMeta {
  repository: string;
  branch: string;
  commit: string;
  updatedAt: string;
  upstream: {
    repository: string;
    branch: string;
    commit: string;
    source: string;
    ruleSets: number;
    jsonFiles: number;
    binaryFiles: number;
    binaryOnly: number;
    files: number;
    bytes: number;
  };
  stats: {
    totalRuleSets: number;
    totalRules: number;
    upstreamRules: number;
    localCount: number;
    noConvertCount: number;
    upstreamSiteCount: number;
    upstreamIpCount: number;
    skippedDomainRegexCount: number;
    binaryOnlyCount: number;
    unsupportedLocalCount: number;
    byTarget: Record<string, number>;
  };
  reports: {
    localUnsupported: LocalUnsupportedReportEntry[];
    binaryOnly: string[];
    skippedDomainRegex: Record<string, number>;
  };
}

export interface CatalogData {
  meta: CatalogMeta;
  items: RuleItem[];
}

export interface BasketEntry {
  id: string;
  policy?: string;
}
