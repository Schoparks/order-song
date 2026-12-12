import { GlassButton, GlassInput } from "./glass";
import { IconButton } from "./IconButton";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, CloudDownload, ListMusic, Pencil, Plus, Shuffle, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import type { Playlist, PlaylistItem } from "../types";
import { CardDialog, ConfirmDialog, EmptyState } from "./common";
import { UnavailableTracksDialog, type BatchOrderResult } from "./TrackAvailability";
import { RandomPlaylistOrderDialog } from "./RandomPlaylistOrderDialog";
import { TrackList, type PlaylistMembership } from "./TrackList";

function PlaylistCover({ playlist }: { playlist: Playlist }) {
  return (
    <span className={`playlistCover tone${playlist.id % 5}`} aria-hidden="true">
      <ListMusic />
    </span>
  );
}

export function PlaylistsView({
  toolbar,
  token,
  roomId,
  playlists,
  playlistMap,
  queuedKeys,
  qqMusicEnabled,
  onChanged,
}: {
  toolbar: HTMLElement | null;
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

  const actions = (
    <div className="toolbarActions">
      {selected ? (
        <IconButton className="playlistBack" label="返回歌单列表" onClick={() => setSelected(null)}><ChevronLeft /></IconButton>
      ) : (
        <>
          <IconButton label="新建歌单" aria-haspopup="dialog" onClick={() => { setDialogError(""); setCreateOpen(true); }}><Plus /></IconButton>
          <IconButton label="导入歌单" aria-haspopup="dialog" onClick={() => { setImportMessage(""); setImportOpen(true); }}><CloudDownload /></IconButton>
        </>
      )}
    </div>
  );
  const header = toolbar && createPortal(actions, toolbar);

  if (selected) {
    const selectedItemCount = itemsQuery.data?.length ?? selected.item_count ?? 0;
    return (
      <div className="playlistDetail">
        {header}
        <div className="sectionToolbar">
          <PlaylistCover playlist={selected} />
          <div className="editableTitle">
            <div>
              <h3 title={selected.name}>{selected.name}</h3>
              <span>{selectedItemCount} 首歌曲</span>
            </div>
            <IconButton
              className="titleEditButton"
              label="重命名歌单"
              aria-haspopup="dialog"
              onClick={() => {
                setDialogError("");
                setRenameName(selected.name);
                setRenameOpen(true);
              }}
            >
              <Pencil aria-hidden="true" />
            </IconButton>
          </div>
          <IconButton
            className="shuffleAction" label="随机点歌" item={selected.name} aria-haspopup="dialog"
            disabled={selectedItemCount < 1}
            onClick={() => openRandomOrderDialog(selected, selectedItemCount)}
          >
            <Shuffle />
          </IconButton>
        </div>
        {itemsQuery.isLoading ? <p className="hintText" role="status">正在加载歌单…</p>
          : itemsQuery.error ? <p className="actionError" role="alert">{itemsQuery.error.message}</p>
          : <TrackList
              items={(itemsQuery.data || []).map((item) => ({ track: item.track }))}
              token={token}
              roomId={roomId}
              playlists={playlists}
              queuedKeys={queuedKeys}
              playlistMap={playlistMap}
              onChanged={onChanged}
            />}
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
                <button type="button" className="glassButton" onClick={() => setRenameOpen(false)} disabled={savingDialog === "rename"}>取消</button>
                <GlassButton type="submit" material="tinted" className="primaryButton" disabled={!renameName.trim() || savingDialog === "rename"}><Check />{savingDialog === "rename" ? "保存中…" : "保存"}</GlassButton>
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
      {header}
      {!importOpen && importMessage && <p className="hintText">{importMessage}</p>}
      {!playlists.length && <EmptyState title="暂无歌单" meta="搜索后可将歌曲加入歌单。" />}
      {playlists.map((playlist) => (
        <article key={playlist.id} className="playlistRow">
          <div className="playlistEntry">
            <PlaylistCover playlist={playlist} />
            <div className="playlistEntryTitle">
              <h4 title={playlist.name}>{playlist.name}</h4>
              <button type="button" className="playlistEntryOpen" title="打开歌单" aria-label={`打开歌单 ${playlist.name}`} onClick={() => setSelected(playlist)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
            <span>{playlist.item_count || 0} 首歌曲</span>
          </div>
          <div className="rowActions playlistRowActions">
            <IconButton
              className="shuffleAction" label="随机点歌" item={playlist.name} aria-haspopup="dialog"
              onClick={() => openRandomOrderDialog(playlist)}
              disabled={(playlist.item_count || 0) < 1}
            >
              <Shuffle />
            </IconButton>
            <IconButton className="danger playlistDeleteButton"
              label="删除歌单" item={playlist.name} aria-haspopup="dialog"
              onClick={() => setDeleteTarget(playlist)}
            >
              <Trash2 aria-hidden="true" />
            </IconButton>
          </div>
        </article>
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
              <button type="button" className="glassButton" onClick={() => setCreateOpen(false)} disabled={savingDialog === "create"}>取消</button>
              <GlassButton type="submit" material="tinted" className="primaryButton" disabled={!newName.trim() || savingDialog === "create"}><Plus />{savingDialog === "create" ? "创建中…" : "创建"}</GlassButton>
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
            <p className="hintText">请使用含歌单 ID 的完整链接，暂不支持短链接。</p>
            <label className="fieldLabel"><span>导入后的歌单名（可留空）</span><GlassInput clearable={false} className="w-full songField" value={playlistName} onValueChange={setPlaylistName} placeholder="默认使用原歌单名" /></label>
            {importMessage && <p className="actionError" role="alert">{importMessage}</p>}
            <div className="dialogActions">
              <button type="button" className="glassButton" onClick={() => setImportOpen(false)} disabled={importing}>取消</button>
              <GlassButton type="submit" material="tinted" className="primaryButton" disabled={importing || !playlistUrl.trim()}>
                <CloudDownload />{importing ? "导入中" : "导入"}
              </GlassButton>
            </div>
          </form>
        </CardDialog>
      )}
    </div>
  );
}
