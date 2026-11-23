import {
  Activity,
  Github,
  Layers,
  Moon,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import type { CatalogMeta } from '../types';

interface HeaderProps {
  meta: CatalogMeta;
  basketCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenBasket: () => void;
  onOpenReport: () => void;
}

export function Header({
  meta,
  basketCount,
  theme,
  onToggleTheme,
  onOpenBasket,
  onOpenReport,
}: HeaderProps) {
  const shortUpstream = meta.upstream.commit
    ? meta.upstream.commit.slice(0, 7)
    : 'latest';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sky-400 shadow-sm dark:bg-sky-500/15 dark:ring-1 dark:ring-sky-400/30">
            <Layers className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                MiCat-S/Rule
              </h1>
              <span className="hidden rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-500/20 sm:inline-flex dark:text-emerald-300">
                每日 11:17 同步
              </span>
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              多客户端代理分流规则目录 · 6 客户端自动转换
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenReport}
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 md:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800"
            title="查看同步状态与转换报告"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-500" />
            <span className="font-mono text-[11px]">Yuu518@{shortUpstream}</span>
          </button>

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="同步状态与报告"
            aria-label="同步状态与报告"
          >
            <Activity className="h-4 w-4 text-emerald-500" />
          </button>

          <button
            type="button"
            onClick={onOpenBasket}
            className="relative inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>批量导出</span>
            {basketCount > 0 && (
              <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-sky-400 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-950 dark:bg-slate-950 dark:text-sky-300">
                {basketCount}
              </span>
            )}
          </button>

          <a
            href={`https://github.com/${meta.repository}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
            title="打开 GitHub 仓库"
            aria-label="打开 GitHub 仓库"
          >
            <Github className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
            title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
            aria-label="切换主题"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
