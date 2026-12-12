import { GlassButton, Checkbox, GlassInput } from "./glass";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Heart, Plus } from "lucide-react";
import { IconButton } from "./IconButton";
import { api } from "../lib/api";
import { UnavailableTrackActions, unavailableTrackFromError } from "./TrackAvailability";
import { trackKey, trackPayload } from "../lib/track";
import type { Playlist, Track } from "../types";
import { CardDialog, EmptyState, TrackCover } from "./common";
import { BilibiliCollectionActions } from "./BilibiliCollectionActions";
import { TrackDetails, TrackSummary } from "./TrackDetails";

export interface PlaylistMembership {
  item_id: number;
  playlist_id: number;
  playlist_name: string;
}

export function TrackList({
  items,
  ranked = false,
  token,
  roomId,
  playlists,
  queuedKeys,
  playlistMap,
  onChanged,
  expandBilibiliParts = false,
  prioritizePlaylistMatches = false,
}: {
  items: Array<{ track: Track; order_count?: number; partNumber?: number }>;
  ranked?: boolean;
  token: string;
  roomId: number;
  playlists: Playlist[];
  queuedKeys: Set<string>;
  playlistMap: Record<string, PlaylistMembership[]>;
  onChanged: () => void;
  expandBilibiliParts?: boolean;
  prioritizePlaylistMatches?: boolean;
}) {
  const visibleItems = useMemo(() => {
    if (!prioritizePlaylistMatches) return items;
    return items
      .map((item, index) => ({
        item,
        index,
        inPlaylist: isTrackInPlaylist(item.track, playlistMap),
      }))
      .sort((a, b) => Number(b.inPlaylist) - Number(a.inPlaylist) || a.index - b.index)
      .map(({ item }) => item);
  }, [items, playlistMap, prioritizePlaylistMatches]);

  if (!visibleItems.length) {
    return ranked
      ? <EmptyState title="还没有热门歌曲" meta="点过的歌会按点播次数排序。" />
      : <EmptyState title="歌单里还没有歌" meta="点按歌曲旁的爱心即可收藏。" />;
  }
  return (
    <div className={ranked ? "songList ranked" : "songList"}>
      {visibleItems.map(({ track, order_count, partNumber }, index) => (
        <TrackRow
          key={trackKey(track)}
          track={track}
          rank={ranked ? index + 1 : undefined}
          orderCount={order_count}
          partNumber={partNumber}
          token={token}
          roomId={roomId}
          playlists={playlists}
          queued={queuedKeys.has(trackKey(track))}
          queuedKeys={queuedKeys}
          playlistMap={playlistMap}
          playlistMemberships={playlistMap[trackKey(track)] || []}
          onChanged={onChanged}
          expandBilibiliParts={expandBilibiliParts}
          prioritizePlaylistMatches={prioritizePlaylistMatches}
        />
      ))}
    </div>
  );
}

function isTrackInPlaylist(track: Track, playlistMap: Record<string, PlaylistMembership[]>): boolean {
  if ((playlistMap[trackKey(track)] || []).length > 0) return true;
  return Array.isArray(track.parts) && track.parts.some((part) => (playlistMap[trackKey(part)] || []).length > 0);
}

function TrackRow({
  track: initialTrack,
  rank,
  orderCount,
  partNumber,
  token,
  roomId,
  playlists,
  queued,
  queuedKeys,
  playlistMap,
  playlistMemberships,
  onChanged,
  expandBilibiliParts,
  prioritizePlaylistMatches,
}: {
  track: Track;
  rank?: number;
  orderCount?: number;
  partNumber?: number;
  token: string;
  roomId: number;
  playlists: Playlist[];
  queued: boolean;
  queuedKeys: Set<string>;
  playlistMap: Record<string, PlaylistMembership[]>;
  playlistMemberships: PlaylistMembership[];
  onChanged: () => void;
  expandBilibiliParts: boolean;
  prioritizePlaylistMatches: boolean;
}) {
  const [failedTrack, setFailedTrack] = useState<Track | null>(null);
  useEffect(() => { setFailedTrack(null); }, [initialTrack]);
  const track = initialTrack.availability === "unavailable" ? initialTrack : failedTrack || initialTrack;
  const unavailable = track.availability === "unavailable";
  const [busy, setBusy] = useState<"queue" | "playlist" | null>(null);
  const [queueError, setQueueError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const playlisted = playlistMemberships.length > 0;
  const parts = track.source === "bilibili" && Array.isArray(track.parts) ? track.parts : [];
  const expandable = expandBilibiliParts && parts.length > 0;
  return (
    <>
      <article className={`songRow ${unavailable ? "songRowUnavailable" : ""}`}>
        {rank != null && <span className="songRank">{rank}</span>}
        <TrackCover track={track} />
        <TrackSummary track={track} partNumber={partNumber} partCount={expandable ? parts.length : undefined} orderCount={orderCount} />
        <div className="rowActions">
          {expandable ? (
            <>
              {expanded && (
                <BilibiliCollectionActions track={track} parts={parts} token={token} roomId={roomId}
                  playlists={playlists} onChanged={onChanged} />
              )}
              <IconButton label={expanded ? "收起合集" : "展开合集"} item={track.title}
                className="expandParts" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
                <ChevronDown />
              </IconButton>
            </>
          ) : unavailable ? (
            <UnavailableTrackActions track={track} token={token} onChanged={onChanged} />
          ) : (
            <>
              <IconButton
                label={busy === "queue" ? "点歌中" : queued ? "已点" : "点歌"}
                item={track.title}
                className={queued ? "orderAction queued" : "orderAction"}
                busy={busy === "queue"}
                disabled={queued || busy !== null}
                onClick={async () => {
                  setBusy("queue");
                  setQueueError("");
                  try {
                    await api(`/api/rooms/${roomId}/queue`, { method: "POST", token, json: trackPayload(track) });
                    onChanged();
                  } catch (error) {
                    const failed = unavailableTrackFromError(error);
                    if (failed) { setFailedTrack(failed); onChanged(); }
                    setQueueError(error instanceof Error ? error.message : "点歌失败，请重试");
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {queued ? <Check /> : <Plus />}
              </IconButton>
              <PlaylistQuickButton
                track={track}
                token={token}
                playlists={playlists}
                memberships={playlistMemberships}
                playlisted={playlisted}
                busy={busy === "playlist"}
                setBusy={(value) => setBusy(value ? "playlist" : null)}
                onChanged={onChanged}
              />
            </>
          )}
        </div>
      </article>
      {queueError && <p className="actionError rowActionError" role="alert">{queueError}</p>}
      {expandable && expanded && (
        <section className="songPartsCard" aria-label={`${track.title} 分P`}>
          <TrackList
            items={parts.map((part, index) => ({
              track: part,
              partNumber: part.part_number ?? index + 1,
            }))}
            token={token}
            roomId={roomId}
            playlists={playlists}
            queuedKeys={queuedKeys}
            playlistMap={playlistMap}
            onChanged={onChanged}
            prioritizePlaylistMatches={prioritizePlaylistMatches}
          />
        </section>
      )}
    </>
  );
}

function PlaylistQuickButton({
  track,
  token,
  playlists,
  memberships,
  playlisted,
  busy,
  setBusy,
  onChanged,
}: {
  track: Track;
  token: string;
  playlists: Playlist[];
  memberships: PlaylistMembership[];
  playlisted: boolean;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        className="favoriteAction"
        label={playlisted ? "已收藏，编辑歌单" : "收藏到歌单"}
        item={track.title}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-favorite={playlisted}
        disabled={busy}
        onClick={() => setOpen(true)}
      >
        <Heart aria-hidden="true" fill={playlisted ? "currentColor" : "none"} />
      </IconButton>
      {open && (
        <PlaylistPickerCard
          track={track}
          token={token}
          playlists={playlists}
          memberships={memberships}
          busy={busy}
          setBusy={setBusy}
          onClose={() => setOpen(false)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}

function PlaylistPickerCard({
  track,
  token,
  playlists,
  memberships,
  busy,
  setBusy,
  onClose,
  onChanged,
}: {
  track: Track;
  token: string;
  playlists: Playlist[];
  memberships: PlaylistMembership[];
  busy: boolean;
  setBusy: (value: boolean) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [localPlaylists, setLocalPlaylists] = useState(playlists);
  const [checkedIds, setCheckedIds] = useState(() => new Set(memberships.map((item) => item.playlist_id)));
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const membershipByPlaylist = useMemo(
    () => new Map(memberships.map((item) => [item.playlist_id, item])),
    [memberships],
  );

  async function createPlaylist() {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setError("");
    setBusy(true);
    try {
      const created = await api<Playlist>("/api/playlists", { method: "POST", token, json: { name } });
      setLocalPlaylists((items) => [...items, created]);
      setCheckedIds((previous) => {
        const next = new Set(previous);
        next.add(created.id);
        return next;
      });
      setNewName("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建歌单失败");
    } finally {
      setCreating(false);
      setBusy(false);
    }
  }

  async function saveMemberships() {
    setError("");
    setBusy(true);
    try {
      for (const membership of memberships) {
        if (!checkedIds.has(membership.playlist_id)) {
          await api(`/api/playlists/${membership.playlist_id}/items/${membership.item_id}`, { method: "DELETE", token });
        }
      }
      for (const playlist of localPlaylists) {
        if (checkedIds.has(playlist.id) && !membershipByPlaylist.has(playlist.id)) {
          await api(`/api/playlists/${playlist.id}/items`, { method: "POST", token, json: trackPayload(track) });
        }
      }
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存收藏失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CardDialog title="收藏到歌单" onClose={onClose} busy={busy}>
      <div className="pickerTrack">
        <TrackCover track={track} />
        <TrackDetails track={track} />
      </div>
      <form className="inlineCreate dialogCreate" onSubmit={(event) => { event.preventDefault(); createPlaylist(); }}>
        <label className="fieldLabel growField"><span>新歌单名称</span><GlassInput clearable={false} className="w-full songField" value={newName} onValueChange={setNewName} placeholder="例如：通勤" /></label>
        <IconButton type="submit" className="orderAction" label="新建歌单" busy={creating}
          disabled={busy || !newName.trim()}><Plus /></IconButton>
      </form>
      {localPlaylists.length ? (
        <div className="playlistPickerList">
          {localPlaylists.map((playlist) => (
            <div className="checkRow" key={playlist.id}>
              <Checkbox
                disabled={busy}
                shape="circle"
                label={playlist.name}
                checked={checkedIds.has(playlist.id)}
                onChange={(checked) => {
                  setCheckedIds((previous) => {
                    const next = new Set(previous);
                    if (checked) next.add(playlist.id);
                    else next.delete(playlist.id);
                    return next;
                  });
                }}
              />
              <em>{playlist.item_count || 0} 首</em>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="暂无歌单" meta="创建一个歌单后再保存。" />
      )}
      {error && <p className="actionError" role="alert">{error}</p>}
      <div className="dialogActions">
        <button type="button" className="glassButton" onClick={onClose} disabled={busy}>取消</button>
        <GlassButton material="tinted" className="primaryButton" onClick={saveMemberships} disabled={busy}>
          <Check />{busy && !creating ? "保存中" : "保存"}
        </GlassButton>
      </div>
    </CardDialog>
  );
}
