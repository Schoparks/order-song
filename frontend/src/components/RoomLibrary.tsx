import { memo, useEffect, useState } from "react";
import { Flame, Heart, History, ListMusic } from "lucide-react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { ScrollArea, SegmentedTabs } from "./common";
import { QueueTabs, type QueueTab } from "./QueuePlayer";
import { PlaylistsView } from "./SearchPlaylists";
import { TrackList, type PlaylistMembership } from "./TrackList";
import type { Playlist, QueueItem, TrendingItem } from "../types";

export type Tab = "trending" | "playlists" | "queue";

type Navigation = {
  tab: Tab;
  onTabChange: (value: Tab) => void;
  mobile: boolean;
};

const sections = [
  { value: "trending", label: "热门", icon: <Flame /> },
  { value: "playlists", label: "歌单", icon: <Heart /> },
];
const sectionsWithQueue = [...sections, { value: "queue", label: "队列", icon: <ListMusic /> }];

export function LibraryTabs({ tab, onTabChange, mobile, withQueue }: Navigation & { withQueue: boolean }) {
  return (
    <SegmentedTabs
      className={mobile ? "" : "libraryTabs"}
      label={mobile ? "主要内容" : "内容分类"}
      items={withQueue ? sectionsWithQueue : sections}
      value={tab}
      onChange={(value) => onTabChange(value as Tab)}
    />
  );
}

type RoomLibraryProps = Navigation & {
  token: string;
  roomId: number;
  queuedKeys: Set<string>;
  queue?: QueueItem[];
  history?: QueueItem[];
  trending?: TrendingItem[];
  playlists: Playlist[];
  playlistMap: Record<string, PlaylistMembership[]>;
  qqMusicEnabled: boolean;
  notice: string;
  onChanged: () => void;
};

// The player ticks several times a second. Only redraw the lists when their own data changes.
export const RoomLibrary = memo(function RoomLibrary({
  tab, onTabChange, mobile, token, roomId, queuedKeys, queue = [], history = [], trending = [],
  playlists, playlistMap, qqMusicEnabled, notice, onChanged,
}: RoomLibraryProps) {
  const queueTabInPrimary = useMediaQuery("(max-width: 1100px)");
  const [queueTab, setQueueTab] = useState<QueueTab>("queue");
  const [playlistToolbar, setPlaylistToolbar] = useState<HTMLDivElement | null>(null);
  const [queueToolbar, setQueueToolbar] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!queueTabInPrimary && tab === "queue") onTabChange("trending");
  }, [queueTabInPrimary, tab, onTabChange]);

  const shared = { token, roomId, queuedKeys, onChanged };
  const queueControls = (
    <>
      <SegmentedTabs
        className="queueTabs"
        label="队列视图"
        value={queueTab}
        onChange={(value) => setQueueTab(value as QueueTab)}
        items={[
          { value: "queue", label: `队列${queue.length ? ` ${queue.length}` : ""}`, icon: <ListMusic /> },
          { value: "history", label: "历史", icon: <History /> },
        ]}
      />
      <div ref={setQueueToolbar} className="queueToolbar" />
    </>
  );
  const queueList = (
    <QueueTabs {...shared} value={queueTab} queue={queue} history={history} toolbar={queueToolbar} />
  );

  return (
    <main className="workspace">
      <section className="glassPanel libraryPanel" aria-label="音乐库">
        <header className="libraryHeader">
          {tab === "queue"
            ? queueTabInPrimary && queueControls
            : <h2>{tab === "trending" ? "热门歌曲" : "我的歌单"}</h2>}
          {tab === "playlists" && <div ref={setPlaylistToolbar} className="playlistToolbar" />}
          {!mobile && <LibraryTabs tab={tab} onTabChange={onTabChange} mobile={false} withQueue={queueTabInPrimary} />}
        </header>
        <ScrollArea className="libraryScroll" resetKey={tab === "queue" ? queueTab : tab}>
          {notice && <p className="hintText" role="status">{notice}</p>}
          {tab === "trending" && (
            <TrackList {...shared} ranked items={trending} playlists={playlists} playlistMap={playlistMap} />
          )}
          {tab === "playlists" && (
            <PlaylistsView
              {...shared}
              toolbar={playlistToolbar}
              playlists={playlists}
              playlistMap={playlistMap}
              qqMusicEnabled={qqMusicEnabled}
            />
          )}
          {tab === "queue" && queueTabInPrimary && queueList}
        </ScrollArea>
      </section>
      {!queueTabInPrimary && (
        <aside className="sideColumn glassPanel" aria-label="播放队列">
          <header className="libraryHeader">{queueControls}</header>
          <ScrollArea className="sideScroll" resetKey={queueTab}>{queueList}</ScrollArea>
        </aside>
      )}
    </main>
  );
});
