import { GlassButton, GlassInput } from "./glass";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Circle, CircleCheck, Search } from "lucide-react";
import { IconButton } from "./IconButton";
import { api } from "../lib/api";
import { trackKey, trackPayload } from "../lib/track";
import { SearchSubmit, SourceFilters, type SearchSource } from "./SearchOverlay";
import { TrackSummary } from "./TrackDetails";
import type { Track } from "../types";
import { CardDialog, EmptyState, ScrollArea, TrackCover } from "./common";
import { unavailableTrackFromError } from "./TrackAvailability";

export function TrackReplacementDialog({ track, token, qqMusicEnabled, onClose, onReplaced }: {
  track: Track; token: string; qqMusicEnabled: boolean; onClose: () => void; onReplaced: (message: string) => void;
}) {
  const [query, setQuery] = useState(track.title);
  const [source, setSource] = useState<SearchSource>("all");
  const [submitted, setSubmitted] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [selected, setSelected] = useState<Track | null>(null);
  const [error, setError] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  async function search(nextSource = source, value = query) {
    const q = value.trim();
    if (!q || replacing) return;
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    setSubmitted(q);
    setSearching(true);
    setSelected(null);
    setResults([]);
    setError("");
    try {
      const items = await api<Track[]>(`/api/search?q=${encodeURIComponent(q)}&source=${nextSource}`, { token, signal: request.signal });
      if (requestRef.current === request) setResults(items);
    } catch (caught) {
      if (!request.signal.aborted && requestRef.current === request) setError(caught instanceof Error ? caught.message : "搜索失败");
    } finally {
      if (requestRef.current === request) setSearching(false);
    }
  }

  async function replace() {
    if (!selected || replacing) return;
    setReplacing(true);
    setError("");
    try {
      const result = await api<{ replaced: number; track: Track }>(`/api/playlists/tracks/${track.id}/replace`, { method: "POST", token, json: trackPayload(selected) });
      onReplaced(result.replaced ? `已在你的 ${result.replaced} 个歌单中替换为“${result.track.title}”。` : "你的歌单中已没有这首歌曲。");
    } catch (caught) {
      const unavailable = unavailableTrackFromError(caught);
      if (unavailable) {
        const update = (item: Track): Track => trackKey(item) === trackKey(unavailable) ? unavailable : { ...item, parts: item.parts?.map(update) };
        setResults((items) => items.map(update));
        setSelected(null);
      }
      setError(caught instanceof Error ? caught.message : "替换失败，请重试");
    } finally {
      setReplacing(false);
    }
  }

  return <CardDialog title="重新搜索" className="replacementDialog" onClose={onClose} busy={replacing}>
    <p className="dialogMessage">{submitted
      ? `选中的歌曲会替换你所有歌单中的“${track.title}”。`
      : "可直接搜索原歌名，也可以修改关键词。"}</p>
    <form className="songSearchForm" role="search" onSubmit={(event) => { event.preventDefault(); void search(); }}>
      <GlassInput clearable={false} className="w-full songField" start={<Search aria-hidden="true" />}
        id="replacement-search" data-dialog-autofocus value={query} onValueChange={setQuery}
        disabled={replacing} aria-label="搜索歌曲" placeholder="歌曲、歌手或 BV 号" enterKeyHint="search" />
      <SearchSubmit busy={searching} disabled={replacing || !query.trim()} />
    </form>
    <SourceFilters source={source} qqMusicEnabled={qqMusicEnabled} onChange={(next) => {
      if (replacing) return;
      setSource(next);
      if (submitted) void search(next, submitted);
    }} />
    {error && <p className="actionError" role="alert">{error}</p>}
    {submitted && (
      <ScrollArea className="replacementResults" resetKey={`${submitted}:${source}`}>
        {searching ? <p className="searchProgress" role="status">正在搜索…</p>
          : results.length ? results.map((result) => (
            <ReplacementResult key={trackKey(result)} track={result} original={track}
              selected={selected} busy={replacing} onSelect={setSelected} />
          )) : !error && <EmptyState title="没有找到歌曲" meta="换个关键词或来源试试。" />}
      </ScrollArea>
    )}
    <div className="replacementFooter">
      {selected && <p className="hintText" role="status">已选：{selected.title}</p>}
      <div className="dialogActions">
        <button type="button" className="glassButton" onClick={onClose} disabled={replacing}>取消</button>
        <GlassButton material="tinted" className="primaryButton" disabled={!selected || replacing || searching} onClick={() => void replace()}>
          <Check />{replacing ? "替换中…" : "替换所有歌单"}
        </GlassButton>
      </div>
    </div>
  </CardDialog>;
}

function ReplacementResult({ track, original, selected, busy, onSelect }: {
  track: Track; original: Track; selected: Track | null; busy: boolean; onSelect: (track: Track) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const parts = track.parts || [];
  const same = trackKey(track) === trackKey(original);
  const unavailable = track.availability === "unavailable";
  const checked = selected && trackKey(track) === trackKey(selected);
  return <>
    <article className={`songRow replacementRow ${unavailable ? "songRowUnavailable" : ""}`}>
      <TrackCover track={track} />
      <TrackSummary track={track} partNumber={track.part_number ?? undefined} partCount={parts.length} />
      {parts.length ? (
        <IconButton label={expanded ? "收起合集" : "展开合集"} item={track.title} className="expandParts"
          aria-expanded={expanded} disabled={busy} onClick={() => setExpanded(!expanded)}>
          <ChevronDown />
        </IconButton>
      ) : same ? <span className="replacementOriginal">原歌曲</span> : !unavailable && (
        <IconButton className="selectReplacement" label="选择" item={track.title}
          aria-pressed={!!checked} disabled={busy} onClick={() => onSelect(track)}>
          {checked ? <CircleCheck /> : <Circle />}
        </IconButton>
      )}
    </article>
    {expanded && <div className="songPartsCard">
      {parts.map((part) => <ReplacementResult key={trackKey(part)} track={part} original={original} selected={selected} busy={busy} onSelect={onSelect} />)}
    </div>}
  </>;
}
