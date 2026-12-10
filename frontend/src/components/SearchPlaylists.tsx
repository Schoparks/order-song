import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassButton, GlassCard, GlassInput } from "./glass";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, CloudDownload, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api } from "../lib/api";
import { formatTime } from "../lib/time";
import { useDialogViewportLock } from "../hooks/useStableViewportHeight";
import type { Playlist, PlaylistItem, Track } from "../types";
import { SegmentedTabs, CardDialog, ConfirmDialog, EmptyState, ScrollArea } from "./common";
import { UnavailableTracksDialog, type BatchOrderResult } from "./TrackAvailability";
import { RandomPlaylistOrderDialog } from "./RandomPlaylistOrderDialog";
import { TrackList, type PlaylistMembership } from "./TrackList";

type SearchSource = "all" | "bilibili" | "netease" | "qq";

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
      <GlassDialogContent id="search-overlay" className="searchSheet" initialFocus={() => searchInputRef.current}
        onPointerDownCapture={(event) => {
          if (historyOpen && !historyScopeRef.current?.contains(event.target as Node)) closeHistory();
        }}>
        <div className="searchSticky">
          <div className="sheetHeader">
            <GlassDialogTitle>搜索</GlassDialogTitle>
            <GlassButton className="iconButton" aria-label="关闭搜索" onClick={onClose}><X /></GlassButton>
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
                placeholder="歌曲、歌手、BV 号或 B 站标题"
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
            <button className="songSearchSubmit" type="submit" disabled={busy || !query.trim()}>{busy ? "搜索中" : "搜索"}</button>
          </form>
          {error && <p className="actionError" role="alert">{error}</p>}
          <SegmentedTabs className="sourceFilters" label="搜索来源" value={source}
            items={[{ value: "all", label: "全部" }, { value: "bilibili", label: "B站" }, { value: "netease", label: "网易云" }, ...(qqMusicEnabled ? [{ value: "qq", label: "QQ音乐" }] : [])]}
            onChange={(value) => changeSource(value as SearchSource)} />
        </div>
        <ScrollArea className="searchResults" resetKey={`${submittedQuery}:${source}`}>
          <TrackList
            items={results.map((track) => ({
              track,
              meta: [
                track.source === "bilibili" ? "B站" : track.source === "netease" ? "网易云" : track.source === "qq" ? "QQ音乐" : track.source,
                track.artist || "未知歌手",
                track.parts?.length ? `合集 · 可点 ${track.parts.length} P` : track.duration_ms ? formatTime(track.duration_ms) : null,
              ].filter(Boolean).join(" · "),
            }))}
            token={token}
            roomId={roomId}
            playlists={playlists}
            queuedKeys={queuedKeys}
            playlistMap={playlistMap}
            onChanged={onChanged}
            expandBilibiliParts
            prioritizePlaylistMatches
          />
        </ScrollArea>
      </GlassDialogContent>
    </GlassDialog>
  );
}

export function PlaylistsView({
  token,
  roomId,
  playlists,
  playlistMap,
  queuedKeys,
  qqMusicEnabled,
  onChanged,
}: {
  token: string;
  roomId: number;
  playlists: Playlist[];
  playlistMap: Record<string, PlaylistMembership[]>;
  queuedKeys: Set<string>;
  qqMusicEnabled: boolean;
  onChanged: () => void;
}) {
  const [selected, setSelected] = useState<Playlist | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameName, setRenameName] = useState("");
  const [savingDialog, setSavingDialog] = useState<"create" | "rename" | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [playlistName, setPlaylistName] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Playlist | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [randomOrderTarget, setRandomOrderTarget] = useState<{ playlist: Playlist; itemCount: number } | null>(null);
  const [randomOrdering, setRandomOrdering] = useState(false);
  const [randomOrderError, setRandomOrderError] = useState("");
  const [batchResult, setBatchResult] = useState<BatchOrderResult | null>(null);
  const itemsQuery = useQuery({
    queryKey: ["playlist-items", selected?.id, token],
    queryFn: () => api<PlaylistItem[]>(`/api/playlists/${selected?.id}/items`, { token }),
    enabled: !!selected,
  });

  async function createPlaylist() {
    const name = newName.trim();
    if (!name) return;
    setSavingDialog("create");
    setDialogError("");
    try {
      await api("/api/playlists", { method: "POST", token, json: { name } });
      setNewName("");
      setCreateOpen(false);
      onChanged();
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "创建歌单失败");
    } finally {
      setSavingDialog(null);
    }
  }

  async function renamePlaylist() {
    if (!selected) return;
    const name = renameName.trim();
    if (!name) return;
    setSavingDialog("rename");
    setDialogError("");
    try {
      await api(`/api/playlists/${selected.id}`, { method: "PATCH", token, json: { name } });
      setSelected({ ...selected, name });
      setRenameOpen(false);
      onChanged();
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "重命名失败");
    } finally {
      setSavingDialog(null);
    }
  }

  async function importPlaylist() {
    const url = playlistUrl.trim();
    if (!url) return;
    setImporting(true);
    setImportMessage("");
    try {
      const result = await api<{ playlist_name: string; added: number; skipped: number; total: number }>("/api/playlists/import", {
        method: "POST",
        token,
        json: { url, name: playlistName.trim() || undefined },
      });
      setPlaylistUrl("");
      setPlaylistName("");
      setImportOpen(false);
      setImportMessage(`已导入「${result.playlist_name}」：${result.added} 首，跳过 ${result.skipped} 首。`);
      onChanged();
    } catch (err) {
      setImportMessage(err instanceof Error ? err.message : "导入失败");
    } finally {
      setImporting(false);
    }
  }

  async function deletePlaylist() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/playlists/${deleteTarget.id}`, { method: "DELETE", token });
      setDeleteTarget(null);
      onChanged();
    } finally {
      setDeleting(false);
    }
  }

  function openRandomOrderDialog(playlist: Playlist, itemCount = playlist.item_count || 0) {
    if (itemCount < 1) return;
    setRandomOrderError("");
    setRandomOrderTarget({ playlist, itemCount });
  }

  async function randomOrderPlaylist(count: number) {
    if (!randomOrderTarget) return;
    setRandomOrdering(true);
    setRandomOrderError("");
    try {
      const result = await api<BatchOrderResult>(`/api/rooms/${roomId}/queue/playlist`, {
        method: "POST",
        token,
        json: { playlist_id: randomOrderTarget.playlist.id, count },
      });
      setRandomOrderTarget(null);
      if (result.skipped_unavailable?.length) setBatchResult(result);
      onChanged();
    } catch (err) {
      setRandomOrderError(err instanceof Error ? err.message : "随机点歌失败");
    } finally {
      setRandomOrdering(false);
    }
  }

  const unavailableDialog = batchResult?.skipped_unavailable?.length ? <UnavailableTracksDialog tracks={batchResult.skipped_unavailable} added={batchResult.added} onClose={() => setBatchResult(null)} /> : null;

  const randomOrderDialog = randomOrderTarget ? (
    <RandomPlaylistOrderDialog
      targetId={randomOrderTarget.playlist.id}
      targetName={randomOrderTarget.playlist.name}
      itemCount={randomOrderTarget.itemCount}
      busy={randomOrdering}
      error={randomOrderError}
      onCancel={() => setRandomOrderTarget(null)}
      onConfirm={randomOrderPlaylist}
    />
  ) : null;

  if (selected) {
    const selectedItemCount = itemsQuery.data?.length ?? selected.item_count ?? 0;
    return (
      <div className="playlistDetail">
        <div className="sectionToolbar">
          <GlassButton className="iconTextButton" onClick={() => setSelected(null)}><ChevronLeft />返回</GlassButton>
          <div className="editableTitle">
            <h3>{selected.name}</h3>
            <button type="button"
              className="titleEditButton"
              title="重命名歌单"
              aria-label="重命名歌单"
              onClick={() => {
                setDialogError("");
                setRenameName(selected.name);
                setRenameOpen(true);
              }}
            >
              <Pencil aria-hidden="true" />
            </button>
          </div>
          <GlassButton
            className="glassButton"
            disabled={selectedItemCount < 1}
            onClick={() => openRandomOrderDialog(selected, selectedItemCount)}
          >
            随机点歌
          </GlassButton>
        </div>
        <TrackList
          items={(itemsQuery.data || []).map((item) => ({ track: item.track }))}
          token={token}
          roomId={roomId}
          playlists={playlists}
          queuedKeys={queuedKeys}
          playlistMap={playlistMap}
          onChanged={onChanged}
        />
        {renameOpen && (
          <CardDialog title="重命名歌单" onClose={() => setRenameOpen(false)} busy={savingDialog === "rename"}>
            <form
              className="dialogForm"
              onSubmit={(event) => {
                event.preventDefault();
                renamePlaylist();
              }}
            >
              <label className="fieldLabel"><span>歌单名称</span><GlassInput clearable={false} className="w-full songField" value={renameName} onValueChange={setRenameName} placeholder="请输入新名称" /></label>
              {dialogError && <p className="actionError" role="alert">{dialogError}</p>}
              <div className="dialogActions">
                <GlassButton type="button" className="glassButton" onClick={() => setRenameOpen(false)} disabled={savingDialog === "rename"}>取消</GlassButton>
                <GlassButton type="submit" material="tinted" className="primaryButton bg-[#007AFF] text-white" disabled={!renameName.trim() || savingDialog === "rename"}><Check />{savingDialog === "rename" ? "保存中…" : "保存"}</GlassButton>
              </div>
            </form>
          </CardDialog>
        )}
        {randomOrderDialog}
        {unavailableDialog}
      </div>
    );
  }

  return (
    <div className="playlistList">
      <div className="sectionToolbar">
        <h3>我的歌单</h3>
        <div className="toolbarActions">
          <GlassButton className="smallButton" onClick={() => { setDialogError(""); setCreateOpen(true); }}><Plus />新建歌单</GlassButton>
          <GlassButton className="smallButton" onClick={() => { setImportMessage(""); setImportOpen(true); }}><CloudDownload />导入歌单</GlassButton>
        </div>
      </div>
      {!importOpen && importMessage && <p className="hintText">{importMessage}</p>}
      {!playlists.length && <EmptyState title="暂无歌单" meta="搜索后可将歌曲加入歌单。" />}
      {playlists.map((playlist) => (
        <GlassCard tint={0.45} role="article" key={playlist.id} className="playlistRow">
          <div className="playlistEntry">
            <div className="playlistEntryTitle">
              <h4>{playlist.name}</h4>
              <button type="button" className="playlistEntryOpen" aria-label={`打开歌单 ${playlist.name}`} onClick={() => setSelected(playlist)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
            <span>{playlist.item_count || 0} 首歌曲</span>
          </div>
          <div className="rowActions playlistRowActions">
            <GlassButton
              className="smallButton"
              onClick={() => {
                openRandomOrderDialog(playlist);
              }}
              disabled={(playlist.item_count || 0) < 1}
            >
              随机点歌
            </GlassButton>
            <button type="button"
              className="playlistDeleteButton"
              aria-label={`删除歌单 ${playlist.name}`}
              onClick={() => {
                setDeleteTarget(playlist);
              }}
            >
              <Trash2 aria-hidden="true" />
            </button>
          </div>
        </GlassCard>
      ))}
      {randomOrderDialog}
      {unavailableDialog}
      {deleteTarget && (
        <ConfirmDialog
          title="删除歌单"
          message={`删除歌单“${deleteTarget.name}”？`}
          confirmText="删除"
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={deletePlaylist}
        />
      )}
      {createOpen && (
        <CardDialog title="新建歌单" onClose={() => setCreateOpen(false)} busy={savingDialog === "create"}>
          <form
            className="dialogForm"
            onSubmit={(event) => {
              event.preventDefault();
              createPlaylist();
            }}
          >
            <label className="fieldLabel"><span>歌单名称</span><GlassInput clearable={false} className="w-full songField" value={newName} onValueChange={setNewName} placeholder="例如：我的最爱" /></label>
            {dialogError && <p className="actionError" role="alert">{dialogError}</p>}
            <div className="dialogActions">
              <GlassButton type="button" className="glassButton" onClick={() => setCreateOpen(false)} disabled={savingDialog === "create"}>取消</GlassButton>
              <GlassButton type="submit" material="tinted" className="primaryButton bg-[#007AFF] text-white" disabled={!newName.trim() || savingDialog === "create"}><Plus />{savingDialog === "create" ? "创建中…" : "创建"}</GlassButton>
            </div>
          </form>
        </CardDialog>
      )}
      {importOpen && (
        <CardDialog title="导入歌单" onClose={() => setImportOpen(false)} busy={importing}>
          <form
            className="dialogForm"
            onSubmit={(event) => {
              event.preventDefault();
              importPlaylist();
            }}
          >
            <label className="fieldLabel"><span>歌单链接</span><GlassInput clearable={false} className="w-full songField" value={playlistUrl} onValueChange={setPlaylistUrl} placeholder={qqMusicEnabled ? "粘贴网易云或 QQ 音乐歌单链接" : "粘贴网易云歌单链接"} /></label>
            <p className="hintText">请粘贴包含歌单 ID 的完整详情链接，暂不支持需要跳转的分享短链。</p>
            <label className="fieldLabel"><span>导入后的歌单名（可留空）</span><GlassInput clearable={false} className="w-full songField" value={playlistName} onValueChange={setPlaylistName} placeholder="默认使用原歌单名" /></label>
            {importMessage && <p className="actionError" role="alert">{importMessage}</p>}
            <div className="dialogActions">
              <GlassButton type="button" className="glassButton" onClick={() => setImportOpen(false)} disabled={importing}>取消</GlassButton>
              <GlassButton type="submit" material="tinted" className="primaryButton bg-[#007AFF] text-white" disabled={importing || !playlistUrl.trim()}>
                <CloudDownload />{importing ? "导入中" : "导入"}
              </GlassButton>
            </div>
          </form>
        </CardDialog>
      )}
    </div>
  );
}
