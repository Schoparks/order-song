import { GlassButton } from "./glass";
import { createContext, useContext, useState } from "react";
import { ListMinus, Search } from "lucide-react";
import { IconButton } from "./IconButton";
import { api, ApiError } from "../lib/api";
import type { Track } from "../types";
import { CardDialog, ConfirmDialog, TrackCover } from "./common";
import { TrackDetails } from "./TrackDetails";
import { trackKey } from "../lib/track";

export const TrackRepairContext = createContext<{ onRepair: (track: Track) => void; canRepair: (track: Track) => boolean }>({ onRepair: () => {}, canRepair: () => false });

export function unavailableTrackFromError(error: unknown): Track | null {
  if (!(error instanceof ApiError) || !error.detail || typeof error.detail !== "object") return null;
  const detail = error.detail as { code?: string; track?: Track };
  return detail.code === "track_unavailable" && detail.track?.availability === "unavailable" ? detail.track : null;
}

export function UnavailableTrackActions({ track, token, onChanged }: {
  track: Track; token: string; onChanged: () => void;
}) {
  const { onRepair, canRepair } = useContext(TrackRepairContext);
  const [confirmRemove, setConfirmRemove] = useState(false);
  if (!canRepair(track)) return null;
  return <>
    <IconButton label="重新搜索" item={track.title} aria-haspopup="dialog" className="repairAction"
      onClick={() => onRepair(track)} disabled={!track.id}><Search /></IconButton>
    <IconButton label="移出所有歌单" item={track.title} aria-haspopup="dialog" className="danger"
      onClick={() => setConfirmRemove(true)} disabled={!track.id}><ListMinus /></IconButton>
    {confirmRemove && <ConfirmDialog title="移出所有歌单" message={`将“${track.title}”从你的所有歌单移除？`} confirmText="全部移除" onCancel={() => setConfirmRemove(false)} onConfirm={async () => {
      await api(`/api/playlists/tracks/${track.id}`, { method: "DELETE", token });
      setConfirmRemove(false);
      onChanged();
    }} />}
  </>;
}

export interface BatchOrderResult { skipped_unavailable?: Track[]; added?: number }

export function UnavailableTracksDialog({ tracks, added, onClose }: {
  tracks: Track[]; added?: number; onClose: () => void;
}) {
  return <CardDialog title="部分歌曲已失效" onClose={onClose}>
    <p className="dialogMessage">{added ? `已点 ${added} 首，` : ""}以下 {tracks.length} 首歌曲已跳过。</p>
    <div className="unavailableTrackList">
      {tracks.map((track) => <div className="pickerTrack" key={trackKey(track)}>
        <TrackCover track={track} />
        <TrackDetails track={track} />
      </div>)}
    </div>
    <div className="dialogActions"><GlassButton material="tinted" className="primaryButton" onClick={onClose}>知道了</GlassButton></div>
  </CardDialog>;
}
