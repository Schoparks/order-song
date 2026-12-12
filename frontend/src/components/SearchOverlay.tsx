import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassInput } from "./glass";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { IconButton } from "./IconButton";
import { api } from "../lib/api";
import { useDialogViewportLock } from "../hooks/useStableViewportHeight";
import type { Playlist, Track } from "../types";
import { SegmentedTabs, EmptyState, ScrollArea } from "./common";
import { TrackList, type PlaylistMembership } from "./TrackList";

export type SearchSource = "all" | "bilibili" | "netease" | "qq";

export function SearchSubmit({ busy, disabled }: { busy: boolean; disabled: boolean }) {
  return (
    <IconButton type="submit" label={busy ? "搜索中" : "搜索"} className="songSearchSubmit"
      busy={busy} disabled={disabled}><ArrowRight /></IconButton>
  );
}

export function SourceFilters({ source, qqMusicEnabled, onChange }: {
  source: SearchSource;
  qqMusicEnabled: boolean;
  onChange: (value: SearchSource) => void;
}) {
  return (
    <SegmentedTabs className="sourceFilters" label="搜索来源" value={source}
      items={[
        { value: "all", label: "全部" },
        { value: "bilibili", label: "B站" },
        { value: "netease", label: "网易云" },
        ...(qqMusicEnabled ? [{ value: "qq", label: "QQ音乐" }] : []),
      ]}
      onChange={(value) => onChange(value as SearchSource)} />
  );
}

export function SearchOverlay({
  token,
  roomId,
  queuedKeys,
  playlistMap,
  playlists,
  historyLimit,
  qqMusicEnabled,
  onClose,
  onChanged,
}: {
  token: string;
  roomId: number;
  queuedKeys: Set<string>;
  playlistMap: Record<string, PlaylistMembership[]>;
  playlists: Playlist[];
  historyLimit: number;
  qqMusicEnabled: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  useDialogViewportLock();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("searchHistory") || "[]") as string[];
    } catch {
      return [];
    }
  });
  const [results, setResults] = useState<Track[]>([]);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [source, setSource] = useState<SearchSource>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyVisible, setHistoryVisible] = useState(false);
  const [activeHistory, setActiveHistory] = useState(-1);
  const historyOpen = historyVisible && history.length > 0;
  const historyScopeRef = useRef<HTMLDivElement | null>(null);
  const searchRequestRef = useRef<{ id: number; controller: AbortController } | null>(null);

  useEffect(() => () => searchRequestRef.current?.controller.abort(), []);

  function closeHistory() {
    setHistoryVisible(false);
    setActiveHistory(-1);
  }

  function clearHistory() {
    localStorage.removeItem("searchHistory");
    setHistory([]);
    searchInputRef.current?.focus();
    closeHistory();
  }

  function selectHistory(item: string) {
    setQuery(item);
    void run(item);
  }

  useEffect(() => {
    if (historyOpen && activeHistory >= 0) {
      document.getElementById(`song-history-${activeHistory}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeHistory, historyOpen]);

  async function run(nextQuery = query, nextSource = source, writeHistory = true) {
    const q = nextQuery.trim();
    if (!q) return;
    setSubmittedQuery(q);
    setBusy(true);
    setError("");
    closeHistory();
    if (writeHistory) {
      const nextHistory = [q, ...history.filter((item) => item !== q)].slice(0, historyLimit);
      setHistory(nextHistory);
      localStorage.setItem("searchHistory", JSON.stringify(nextHistory));
    }
    searchRequestRef.current?.controller.abort();
    const request = { id: (searchRequestRef.current?.id || 0) + 1, controller: new AbortController() };
    searchRequestRef.current = request;
    try {
      const nextResults = await api<Track[]>(`/api/search?q=${encodeURIComponent(q)}&source=${nextSource}`, { token, signal: request.controller.signal });
      if (searchRequestRef.current?.id === request.id) setResults(nextResults);
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError") && searchRequestRef.current?.id === request.id) {
        setResults([]);
        setError(err instanceof Error ? err.message : "搜索失败");
      }
    } finally {
      if (searchRequestRef.current?.id === request.id) setBusy(false);
    }
  }

  function changeSource(nextSource: SearchSource) {
    setSource(nextSource);
    if (submittedQuery) void run(submittedQuery, nextSource, false);
  }

  return (
    <GlassDialog open closeOnOutsidePress={false} dismissible={!historyOpen} onDismissAttempt={closeHistory} onOpenChange={(open) => { if (!open) onClose(); }}>
      <GlassDialogContent id="search-overlay" className={submittedQuery ? "searchSheet" : "searchSheet compactSearch"} tint={0.9} blur={20} dim={0.22} initialFocus={() => searchInputRef.current}
        onPointerDownCapture={(event) => {
          if (historyOpen && !historyScopeRef.current?.contains(event.target as Node)) closeHistory();
        }}>
        <div className="searchSticky">
          <div className="sheetHeader">
            <GlassDialogTitle>搜索歌曲</GlassDialogTitle>
            <IconButton label="关闭搜索" onClick={onClose}><X /></IconButton>
          </div>
          <form className="songSearchForm" role="search" onSubmit={(event) => { event.preventDefault(); void run(); }}>
            <div className="songSearchField" ref={historyScopeRef}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) closeHistory(); }}>
              <GlassInput clearable={false} start={<Search aria-hidden="true" />} className="songField w-full"
                ref={searchInputRef} id="song-search-input" value={query} aria-label="搜索歌曲"
                role="combobox" aria-expanded={historyOpen} aria-controls={historyOpen ? "song-search-history" : undefined}
                aria-activedescendant={historyOpen && activeHistory >= 0 ? `song-history-${activeHistory}` : undefined}
                autoComplete="off" enterKeyHint="search"
                onValueChange={(value) => { setQuery(value); closeHistory(); }}
                onFocus={() => setHistoryVisible(true)} onClick={() => setHistoryVisible(true)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && history.length) {
                    event.preventDefault();
                    setHistoryVisible(true);
                    setActiveHistory((index) => event.key === "ArrowDown" ? Math.min(index + 1, history.length - 1)
                      : index < 0 ? history.length - 1 : Math.max(0, index - 1));
                  } else if (event.key === "Enter" && historyOpen && activeHistory >= 0) {
                    event.preventDefault();
                    selectHistory(history[activeHistory]);
                  }
                }}
                placeholder="歌曲、歌手或 BV 号"
              />
              {historyOpen && (
                <div className="songHistoryCard" onMouseDown={(event) => event.preventDefault()}>
                  <div className="songHistoryHeading">
                    <span id="song-history-heading">最近搜索</span>
                    <button type="button" className="songHistoryClear" aria-label="清空搜索记录" onClick={clearHistory}>清空</button>
                  </div>
                  <ul role="listbox" id="song-search-history" aria-labelledby="song-history-heading">
                    {history.map((item, index) => (
                      <li key={item} id={`song-history-${index}`} role="option" aria-selected={index === activeHistory}
                        onClick={() => selectHistory(item)}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <SearchSubmit busy={busy} disabled={!query.trim()} />
          </form>
          <SourceFilters source={source} qqMusicEnabled={qqMusicEnabled} onChange={changeSource} />
        </div>
        <ScrollArea className="searchResults" resetKey={`${submittedQuery}:${source}`}>
          {error ? <p className="actionError" role="alert">{error}</p>
            : busy ? <p role="status" className="searchProgress">正在搜索…</p>
            : results.length ? (
              <TrackList
                items={results.map((track) => ({ track }))}
                token={token}
                roomId={roomId}
                playlists={playlists}
                queuedKeys={queuedKeys}
                playlistMap={playlistMap}
                onChanged={onChanged}
                expandBilibiliParts
                prioritizePlaylistMatches
              />
            ) : submittedQuery ? (
              <EmptyState title="没有找到歌曲" meta="换个关键词或来源试试。" />
            ) : null}
        </ScrollArea>
      </GlassDialogContent>
    </GlassDialog>
  );
}
