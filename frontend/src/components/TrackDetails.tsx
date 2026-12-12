import type { ReactNode } from "react";
import { sourceLabel } from "../lib/track";
import { formatTime } from "../lib/time";
import type { Track } from "../types";

export function TrackDetails({
  track,
  partNumber,
  secondary,
  trailing,
}: {
  track: Track;
  partNumber?: number;
  secondary?: ReactNode;
  trailing?: ReactNode;
}) {
  const artist = track.artist || "未知歌手";
  const source = partNumber ? `P${partNumber}` : sourceLabel(track.source);
  return (
    <div className="songInfo">
      <strong title={track.title}>{track.title}</strong>
      <div className="songMeta">
        {secondary || (
          <>
            <span className="songArtist" title={artist}>{artist}</span>
            <span>{source}</span>
          </>
        )}
        {trailing}
      </div>
      {track.availability === "unavailable" && (
        <span className="unavailableLabel">已失效 · {track.unavailable_reason || "无法播放"}</span>
      )}
    </div>
  );
}

/** Keep the right-hand column aligned on desktop and fold it into the byline on phones. */
export function TrackSummary({
  track,
  orderCount,
  partNumber,
  partCount,
}: {
  track: Track;
  orderCount?: number;
  partNumber?: number;
  partCount?: number;
}) {
  const length = partCount ? `合集 · ${partCount} P` : track.duration_ms ? formatTime(track.duration_ms) : "";
  const count = orderCount != null ? `${orderCount} 次点播` : null;
  const inlineStat = partCount ? `${partCount} P` : count ? `${orderCount} 次` : length;
  return (
    <>
      <TrackDetails track={track} partNumber={partNumber}
        trailing={inlineStat && <span className="songInlineStat">{inlineStat}</span>} />
      <div className="songStats">
        {count && <span>{count}</span>}
        <span>{length}</span>
      </div>
    </>
  );
}
