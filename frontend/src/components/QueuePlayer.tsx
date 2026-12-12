import { createPortal } from "react-dom";
import { TrackDetails } from "./TrackDetails";
import { ArrowUpToLine, AudioLines, Plus, Shuffle, Trash2 } from "lucide-react";
import { IconButton } from "./IconButton";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { sourceLabel, trackKey, trackPayload } from "../lib/track";
import { UnavailableTrackActions, unavailableTrackFromError } from "./TrackAvailability";
import type { QueueItem, Track } from "../types";
import { EmptyState, TrackCover } from "./common";

export type QueueTab = "queue" | "history";

export function QueueTabs(props: {
  value: QueueTab;
  toolbar: HTMLElement | null;
  queue: QueueItem[];
  history: QueueItem[];
  queuedKeys: Set<string>;
  token: string;
  roomId: number;
  onChanged: () => void;
}) {
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [failedTracks, setFailedTracks] = useState<Record<string, Track>>({});
  useEffect(() => { setFailedTracks({}); }, [props.queue, props.history]);
  const items = props.value === "queue"
    ? props.queue
    : props.history.filter((item) => !props.queuedKeys.has(trackKey(item.track)));
  const visibleItems = items.map((item) => ({ ...item, track: failedTracks[trackKey(item.track)] || item.track }));
  const playingIndex = items.findIndex((item) => item.status === "playing");
  const nextIndex = props.value === "queue" ? items.findIndex((item) => item.status === "queued") : -1;
  const canShuffle = nextIndex >= 0 && items.some((item, index) => index > nextIndex && item.status === "queued");

  async function runAction(key: string, action: () => Promise<unknown>) {
    setPendingAction(key);
    setActionError("");
    try {
      await action();
      props.onChanged();
    } catch (error) {
      const failed = unavailableTrackFromError(error);
      if (failed) { setFailedTracks((previous) => ({ ...previous, [trackKey(failed)]: failed })); props.onChanged(); }
      setActionError(error instanceof Error ? error.message : "队列操作失败，请重试");
    } finally {
      setPendingAction(null);
    }
  }

  if (!items.length) return <EmptyState title={props.value === "queue" ? "队列里还没有歌" : "暂无播放记录"} meta={props.value === "queue" ? "搜索歌曲，或从歌单里点一首。" : "播完或切过的歌会出现在这里。"} />;
  return (
    <div className="songList queueList">
      {canShuffle && props.toolbar && createPortal(
        <IconButton
          className="shuffleAction" label="打乱队列"
          busy={pendingAction === "shuffle"}
          disabled={pendingAction !== null}
          onClick={() => void runAction("shuffle", () => api(`/api/rooms/${props.roomId}/queue/shuffle`, { method: "POST", token: props.token }))}
        >
          <Shuffle />
        </IconButton>, props.toolbar
      )}
      {actionError && <p className="actionError" role="alert">{actionError}</p>}
      {visibleItems.map((item, index) => (
        <article className={`songRow ${item.track.availability === "unavailable" ? "songRowUnavailable" : ""} ${index === playingIndex ? "queueCurrent" : index === nextIndex ? "queueNext" : ""}`} key={item.id}>
          <div className="queueArtwork">
            <TrackCover track={item.track} />
            {index === playingIndex && <AudioLines aria-hidden="true" />}
          </div>
          <TrackDetails track={item.track} secondary={
            <>
              {index === playingIndex ? <span className="queuePosition">当前</span> :
                index === nextIndex ? <span className="queuePosition">下一首</span> :
                item.track.artist && <span className="songArtist" title={item.track.artist}>{item.track.artist}</span>}
              <span>{sourceLabel(item.track.source)}</span>
              <span className="orderedBy" title={item.ordered_by.username}>{item.ordered_by.username} 点播</span>
            </>
          } />
          <div className="rowActions">
            {item.track.availability === "unavailable" && <UnavailableTrackActions track={item.track} token={props.token} onChanged={props.onChanged} />}
            {props.value === "queue" ? (
              <>
                {item.status === "queued" && index !== nextIndex && item.track.availability !== "unavailable" && (
                  <IconButton className="bumpButton" label="顶歌" aria-label={`将 ${item.track.title} 顶到队列前方`}
                    disabled={pendingAction !== null} busy={pendingAction === `bump-${item.id}`}
                    onClick={() => void runAction(`bump-${item.id}`, () => api(`/api/rooms/${props.roomId}/queue/${item.id}/bump`, { method: "POST", token: props.token }))}>
                    <ArrowUpToLine />
                  </IconButton>
                )}
                <IconButton className="danger" label="从队列删除" item={item.track.title}
                  disabled={pendingAction !== null} busy={pendingAction === `delete-${item.id}`}
                  onClick={() => void runAction(`delete-${item.id}`, () => api(`/api/rooms/${props.roomId}/queue/${item.id}`, { method: "DELETE", token: props.token }))}>
                  <Trash2 />
                </IconButton>
              </>
            ) : item.track.availability !== "unavailable" && (
              <IconButton className="orderAction" label="再点一次" item={item.track.title}
                disabled={pendingAction !== null} busy={pendingAction === `requeue-${item.id}`}
                onClick={() => void runAction(`requeue-${item.id}`, () => api(`/api/rooms/${props.roomId}/queue`, { method: "POST", token: props.token, json: trackPayload(item.track) }))}>
                <Plus />
              </IconButton>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
