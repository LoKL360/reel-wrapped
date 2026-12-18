import { useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  Search,
  Sparkles,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  Loader2,
  Pause,
  CalendarDays,
  Clock,
  Info,
  Send,
  Smile,
  Zap,
} from 'lucide-react';
import type { ExportHighlights, FilterType, FriendDossier, GlobalStats, SortField } from '../types/reel';
import { formatDateKey, formatHourLabel, formatNum, formatReactionTime } from '../lib/telemetry';
import { friendNeedsDeepScan } from '../lib/directInboxParser';
import { AnimatedNumber } from './AnimatedNumber';
import { Avatar } from './Avatar';

interface LeaderboardViewProps {
  allFriends: FriendDossier[];
  filteredFriends: FriendDossier[];
  globalStats: GlobalStats;
  highlights: ExportHighlights;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeFilter: FilterType;
  onFilterChange: (f: FilterType) => void;
  sortBy: SortField;
  onSortChange: (s: SortField) => void;
  onSelectFriend: (id: string) => void;
  onOpenWrappedStory: () => void;
  onScanMore?: (friend: FriendDossier) => Promise<void>;
  onPauseFriendScan?: () => void;
  scanningFriendId: string | null;
  /** Conversations already merged into this vault. */
  conversationsLoaded?: number;
  /** Total conversations Instagram returned for the inbox, when known. */
  totalConversations?: number;
  hasMoreThreads?: boolean;
  /** Auto/deep reel scan currently running. */
  isScanningReels?: boolean;
  /** Live status line for the active scan swarm. */
  scanStatusText?: string | null;
  /** Kicks off (or resumes) the reel history scan. */
  onScanMoreReels?: () => void;
  /** Pauses the active full inbox scan cleanly. */
  onPauseReelsScan?: () => void;
}

const FILTER_OPTIONS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'peers', label: '1-on-1' },
  { id: 'groups', label: 'Groups' },
  { id: 'streak', label: 'Streaks' },
  { id: 'night', label: 'Night Owls' },
  { id: 'balanced', label: 'Balanced' },
];

interface HighlightTile {
  key: string;
  label: string;
  icon: ReactNode;
  value: ReactNode;
  sub: string;
}

/**
 * FLIP animation for rank changes: rows slide from their old spot to the new
 * one, and moved rows get a short, soft background flash. Live scans update
 * totals and ranks, so the board moves without jumping. Reduced motion is respected.
 */
function useLeaderboardFlip(friends: FriendDossier[]) {
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const prevTops = useRef(new Map<string, number>());
  const orderKey = friends.map((f) => `${f.id}:${f.totalReels}`).join('|');

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nextTops = new Map<string, number>();
    for (const f of friends) {
      const el = rowRefs.current.get(f.id);
      if (!el) continue;
      const top = el.getBoundingClientRect().top;
      nextTops.set(f.id, top);
      const prev = prevTops.current.get(f.id);
      if (!reduce && prev !== undefined && Math.abs(prev - top) > 1) {
        const delta = prev - top;
        if (typeof el.animate === 'function') {
          el.animate(
            [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
            { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
        el.classList.remove('row-flash');
        void el.offsetWidth;
        el.classList.add('row-flash');
        window.setTimeout(() => el.classList.remove('row-flash'), 1100);
      }
    }
    prevTops.current = nextTops;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  return (id: string) => (el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  };
}

export function LeaderboardView({
  allFriends,
  filteredFriends,
  globalStats,
  highlights,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  sortBy,
  onSortChange,
  onSelectFriend,
  onOpenWrappedStory,
  onScanMore,
  onPauseFriendScan,
  scanningFriendId,
  conversationsLoaded = 0,
  totalConversations,
  hasMoreThreads,
  isScanningReels = false,
  scanStatusText = null,
  onScanMoreReels,
  onPauseReelsScan,
}: LeaderboardViewProps) {
  const knownTotal = Math.max(totalConversations ?? 0, conversationsLoaded);
  const loadedPct =
    knownTotal > 0 ? Math.min(100, Math.round((conversationsLoaded / knownTotal) * 100)) : 0;
  const hasAnyOlderFriend = allFriends.some(friendNeedsDeepScan);
  const allLoaded =
    !isScanningReels && !scanningFriendId && hasMoreThreads === false && !hasAnyOlderFriend;
  const barPct = isScanningReels
    ? Math.max(15, Math.min(92, totalConversations ? loadedPct : 45))
    : allLoaded
      ? 100
      : Math.max(12, Math.min(92, totalConversations ? loadedPct : 45));

  const setRowRef = useLeaderboardFlip(filteredFriends);
  const tiles: HighlightTile[] = [];
  const reaction = highlights.fastestReelReaction;
  const reply = highlights.fastestReelReply;

  if (reaction || reply) {
    if (reaction) {
      const place = reaction.friendName && reaction.friendName !== reaction.actor ? ` · ${reaction.friendName}` : '';
      tiles.push({
        key: 'reaction',
        label: 'Fastest reaction to a Reel',
        icon: <Zap className="w-3.5 h-3.5 text-rose-500" />,
        value: formatReactionTime(reaction.seconds, reaction.granularitySeconds),
        sub: `${reaction.actor} reacted ${reaction.emoji} to your Reel${place}`,
      });
    } else if (reply) {
      const place = reply.friendName && reply.friendName !== reply.actor ? ` in ${reply.friendName}` : '';
      tiles.push({
        key: 'reply',
        label: 'Fastest reply to a Reel',
        icon: <Zap className="w-3.5 h-3.5 text-rose-500" />,
        value: formatReactionTime(reply.seconds, reply.granularitySeconds),
        sub: `${reply.actor} replied${place}`,
      });
    }
    if (reaction && reply) {
      tiles.push({
        key: 'reel-reply',
        label: 'Fastest reply to a Reel',
        icon: <Zap className="w-3.5 h-3.5 text-amber-500" />,
        value: formatReactionTime(reply.seconds, reply.granularitySeconds),
        sub: `${reply.actor} replied to a Reel${reply.friendName && reply.friendName !== reply.actor ? ` · ${reply.friendName}` : ''}`,
      });
    }
  }
  if (highlights.busiestReelHour) {
    tiles.push({
      key: 'busiest-hour',
      label: 'Busiest reel hour',
      icon: <Clock className="w-3.5 h-3.5 text-indigo-500" />,
      value: formatHourLabel(highlights.busiestReelHour.hour),
      sub: `${formatNum(highlights.busiestReelHour.count)} reels shared at this hour`,
    });
  }
  if (highlights.busiestReelDate) {
    tiles.push({
      key: 'busiest-date',
      label: 'Busiest reel day',
      icon: <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />,
      value: formatDateKey(highlights.busiestReelDate.date),
      sub: `${formatNum(highlights.busiestReelDate.count)} reels shared on this day`,
    });
  }
  const topEmoji = highlights.emojiStats[0];
  if (topEmoji) {
    tiles.push({
      key: 'top-emoji',
      label: 'Top reacted emoji',
      icon: <Smile className="w-3.5 h-3.5 text-amber-500" />,
      value: (
        <>
          <span className="text-xl leading-none align-middle mr-1">{topEmoji.emoji}</span>
          <AnimatedNumber value={topEmoji.count} />
        </>
      ),
      sub: `${formatNum(highlights.totalReactions)} reactions in all chats`,
    });
  }
  if (highlights.topSendHour) {
    tiles.push({
      key: 'send-hour',
      label: 'Your top reel hour',
      icon: <Send className="w-3.5 h-3.5 text-emerald-600" />,
      value: formatHourLabel(highlights.topSendHour.hour),
      sub: `${formatNum(highlights.topSendHour.count)} reels sent by you`,
    });
  }

  return (
    <div className="space-y-6">
      {/* Wait note: live scans and large export ZIPs take time. */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-[11px] sm:text-xs text-amber-900 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <p>
          <strong className="font-semibold">Wait at least 1–2 minutes</strong> for the import or live scan to
          finish. Big export ZIPs (some are over 200 MB) read slowly on phones, and scan totals keep rising
          until the last chat is read. Let it finish for the most accurate result.
        </p>
      </div>

      {/* Summary KPI strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Inbox Leaderboard · {allFriends.length} {allFriends.length === 1 ? 'thread' : 'threads'}
            </p>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-900 tracking-tight tabular-nums">
              <AnimatedNumber value={globalStats.totalReels} /> Reels Exchanged
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenWrappedStory}
            className="px-4 py-2.5 rounded-xl brand-gradient text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <Sparkles className="w-4 h-4" />
            <span>Play 5-Slide Wrapped</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          <div>
            <div className="text-xs text-slate-500">Messages Parsed</div>
            <div className="text-lg sm:text-xl font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
              <AnimatedNumber value={globalStats.totalMessages} />
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Peak Streak</div>
            <div className="text-lg sm:text-xl font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
              <AnimatedNumber
                value={globalStats.maxStreak}
                format={(n) => (n > 0 ? `${n} days` : '—')}
              />
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Peak Hour</div>
            <div className="text-lg sm:text-xl font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
              {globalStats.peakHourLabel}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Top Hashtag</div>
            <div className="text-sm sm:text-lg lg:text-xl font-mono font-bold text-rose-600 mt-0.5 truncate">
              {globalStats.topHashtag || '—'}
            </div>
          </div>
        </div>
      </section>

      {tiles.length > 0 && (
        <section
          aria-label="Top highlights from your export"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-display font-bold text-slate-900">Top highlights</h3>
            <span className="text-[11px] font-mono text-slate-400">from all chats in this vault</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {tiles.map((tile) => (
              <div
                key={tile.key}
                className="rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 min-w-0"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  {tile.icon}
                  <span className="truncate">{tile.label}</span>
                </div>
                <div className="mt-1 text-base sm:text-lg font-mono font-bold text-slate-900 tabular-nums truncate">
                  {tile.value}
                </div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5 line-clamp-2" title={tile.sub}>
                  {tile.sub}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reel archive: keeps filling in automatically, with a manual nudge */}
      {onScanMoreReels && (
        <section
          data-tour="scan"
          aria-label="Reel scan status"
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-slate-500 flex items-center gap-2">
                <span>Reel archive</span>
                {(isScanningReels || Boolean(scanningFriendId)) && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                    Live
                  </span>
                )}
              </p>
              <p className="text-sm sm:text-base font-display font-bold text-slate-900 tabular-nums">
                <AnimatedNumber value={globalStats.totalReels} /> reels scanned
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed">
                {isScanningReels || Boolean(scanningFriendId)
                  ? scanStatusText ||
                    `Scanning your history now — ${conversationsLoaded}${knownTotal ? ` of ${knownTotal}` : ''} conversations in. Totals update live as each batch finishes.`
                  : allLoaded
                    ? 'Every reel across every scanned conversation is counted. Tap “Scan again” whenever you want a fresh check for new reels.'
                    : hasAnyOlderFriend
                    ? 'Conversations still have older history. Tap “Scan more reels” — updates stream live until the end of every chat.'
                    : 'Auto-scan paused. Tap “Scan more reels” to continue scanning — totals update live until every conversation reaches the end.'}
              </p>
            </div>

            {/* Always tappable after a run: a scan can stop early or grow stale,
                so the user can always ask for another pass. */}
            <button
              type="button"
              disabled={isScanningReels && !onPauseReelsScan}
              onClick={() => (isScanningReels ? onPauseReelsScan?.() : onScanMoreReels())}
              className="shrink-0 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
            >
              {isScanningReels ? (
                onPauseReelsScan ? (
                  <Pause className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )
              ) : allLoaded ? (
                <RefreshCw className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>
                {isScanningReels ? (onPauseReelsScan ? 'Pause' : 'Scanning') : allLoaded ? 'Scan again' : 'Scan more reels'}
              </span>
            </button>
          </div>

          <div
            className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={knownTotal || 0}
            aria-valuenow={Math.min(conversationsLoaded, knownTotal)}
            aria-label="Conversations scanned"
          >
            <div
              className={`h-full brand-gradient ${isScanningReels ? 'animate-pulse transition-all duration-300' : 'transition-all duration-500'}`}
              style={{ width: `${barPct}%` }}
            />
          </div>
        </section>
      )}

      {/* Search, Segmented Filter & Sort Controls */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search friends, @creators, or #hashtags..."
            aria-label="Search friends, creators, or hashtags"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onFilterChange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label htmlFor="leaderboard-sort" className="sr-only">
            Sort leaderboard by
          </label>
          <select
            id="leaderboard-sort"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortField)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/25 cursor-pointer"
          >
            <option value="totalReels">Sort: Total Reels</option>
            <option value="streak">Sort: Longest Streak</option>
            <option value="nightScore">Sort: Night Owl %</option>
          </select>
        </div>
      </section>

      {/* Ranked Leaderboard List */}
      {filteredFriends.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            No conversations match your current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onFilterChange('all');
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          data-tour="board"
          className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100"
        >
          {filteredFriends.map((f) => {
            const isScanning = scanningFriendId === f.id;
            return (
              <div
                key={f.id}
                ref={setRowRef(f.id)}
                className="anim-row-in first:rounded-t-2xl last:rounded-b-2xl p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-7 text-center font-mono text-sm font-bold text-slate-400 shrink-0 tabular-nums">
                    #{f.rank}
                  </span>
                  <Avatar src={f.avatar} name={f.name} size="md" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectFriend(f.id)}
                        className="text-sm sm:text-base font-display font-bold text-slate-900 hover:text-rose-600 transition-colors truncate text-left cursor-pointer"
                      >
                        {f.name}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {f.handle} · {f.primaryRole} · {f.streakLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5 pl-10 sm:pl-0">
                  {/* Split Ratio Mini Bar */}
                  <div className="w-36 sm:w-44 space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-600 tabular-nums">
                      <span>Them {f.friendRatio}%</span>
                      <span>You {f.youRatio}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${f.friendRatio}%` }}
                      />
                      <div
                        className="h-full bg-indigo-600"
                        style={{ width: `${f.youRatio}%` }}
                      />
                    </div>
                  </div>

                  {/* Total Reels */}
                  <div className="text-right min-w-[76px]">
                    <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                      <AnimatedNumber value={f.totalReels} />
                    </div>
                    <div className="text-[11px] text-slate-500">reels</div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {(isScanning || friendNeedsDeepScan(f)) && onScanMore && (
                      <button
                        type="button"
                        disabled={isScanning && !onPauseFriendScan}
                        onClick={() => (isScanning ? onPauseFriendScan?.() : onScanMore(f))}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          isScanning
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                        <span>{isScanning ? 'Pause' : 'Scan More'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectFriend(f.id)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <span>Dossier</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
