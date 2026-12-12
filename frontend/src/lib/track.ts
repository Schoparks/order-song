import type { Track, TrackSource } from "../types";

const sourceNames: Record<TrackSource, string> = {
  bilibili: "B站",
  netease: "网易云",
  qq: "QQ音乐",
  kugou: "酷狗",
};

export function sourceLabel(source: TrackSource) {
  return sourceNames[source] ?? source;
}

export function escapeText(value: unknown): string {
  return String(value ?? "");
}

export function trackKey(track: Pick<Track, "source" | "source_track_id">): string {
  return `${track.source}:${track.source_track_id}`;
}

export function trackPayload(track: Track): Omit<Track, "id" | "audio_url"> & { audio_url?: string | null } {
  return {
    source: track.source,
    source_track_id: track.source_track_id,
    title: track.title,
    artist: track.artist,
    duration_ms: track.duration_ms,
    cover_url: track.cover_url,
    audio_url: track.audio_url,
  };
}
