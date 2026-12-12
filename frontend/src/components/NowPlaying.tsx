import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { Slider, Switch } from "./glass";
import { ChevronDown, Music2, Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { GlassPopover, GlassPopoverTrigger, GlassPopoverContent } from "./liquid-glass/glass-popover";
import { useAudioController } from "../hooks/useAudioController";
import { createProgressSeekCoordinator, type ProgressSeekCoordinator } from "../hooks/progressSeek";
import { useDialogViewportLock } from "../hooks/useStableViewportHeight";
import { TrackCover, trackCoverSrc } from "./common";
import { IconButton } from "./IconButton";
import { sourceLabel } from "../lib/track";

type AudioController = ReturnType<typeof useAudioController>;
type PlayerProps = { audio: AudioController; queueEmpty: boolean };
const PROGRESS_KEY_CONTROLS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

function useProgressSeek(audio: AudioController) {
  const audioRef = useRef(audio);
  const coordinatorRef = useRef<ProgressSeekCoordinator | null>(null);
  audioRef.current = audio;

  useEffect(() => {
    const coordinator = createProgressSeekCoordinator({
      schedule: (callback) => {
        const frame = window.requestAnimationFrame(callback);
        return () => window.cancelAnimationFrame(frame);
      },
      onSeekingChange: (seeking) => audioRef.current.setIsSeeking(seeking),
      onPreview: (ratio) => audioRef.current.setPositionMs(ratio * audioRef.current.durationMs),
      onCommit: (ratio) => { void audioRef.current.commitSeek(ratio); },
    });
    coordinatorRef.current = coordinator;

    const finish = () => coordinator.finish();
    const cancel = () => coordinator.cancel();
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", finish);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", finish);
      if (coordinatorRef.current === coordinator) coordinatorRef.current = null;
      coordinator.dispose();
    };
  }, []);

  const begin = () => coordinatorRef.current?.begin(audioRef.current.progressRatio);
  const preview = (value: number) => {
    const coordinator = coordinatorRef.current;
    if (!coordinator) return;
    const ratio = value / 1000;
    const standalone = !coordinator.isSeeking();
    if (standalone) coordinator.begin(ratio);
    coordinator.preview(ratio);
    if (standalone) coordinator.finish();
  };
  const finish = () => coordinatorRef.current?.finish();
  const cancel = () => coordinatorRef.current?.cancel();
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (PROGRESS_KEY_CONTROLS.has(event.key) && !coordinatorRef.current?.isSeeking()) begin();
  };
  const onKeyUp = (event: ReactKeyboardEvent) => {
    if (PROGRESS_KEY_CONTROLS.has(event.key)) finish();
  };
  return { begin, preview, finish, cancel, onKeyDown, onKeyUp };
}

function Progress({ audio }: { audio: AudioController }) {
  const seek = useProgressSeek(audio);
  const disabled = !audio.durationMs || audio.loudnessWaiting || !audio.track || audio.track.availability === "unavailable";
  return (
    <div className="npProgress">
      <span>{audio.currentTimeLabel}</span>
      <div onPointerDownCapture={(event) => { if (!disabled && event.button === 0 && event.isPrimary) seek.begin(); }}
        onPointerCancel={seek.cancel} onLostPointerCapture={seek.finish} onBlur={seek.finish}
        onKeyDownCapture={seek.onKeyDown} onKeyUp={seek.onKeyUp}>
        <Slider label="播放进度" disabled={disabled} min={0} max={1000} value={Math.round(audio.progressRatio * 1000)} onChange={seek.preview} />
      </div>
      <span>{audio.durationLabel}</span>
    </div>
  );
}

function TrackIdentity({ audio, queueEmpty }: PlayerProps) {
  const track = audio.track;
  const idleTitle = queueEmpty ? "等待第一首歌" : "等待播放";
  return (
    <div className="npIdentity">
      {track ? <TrackCover track={track} /> : <div className="cover placeholder" aria-hidden="true"><Music2 /></div>}
      <div className="npText">
        <strong title={track?.title}>{track?.title || idleTitle}</strong>
        {track && <span>{track.artist || "未知歌手"} · {sourceLabel(track.source)}</span>}
        {queueEmpty && <span>从搜索或歌单中点歌</span>}
        {audio.audioError
          ? <em role="alert" title={audio.audioError}>{audio.audioError}</em>
          : audio.loudnessWaiting
            ? <em role="status">正在分析响度…</em>
            : audio.orderedBy?.username && <em>{audio.orderedBy.username} 点播</em>}
      </div>
    </div>
  );
}

function Transport({ audio, queueEmpty }: PlayerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const playLabel = audio.playback?.is_playing ? "暂停" : "播放";
  useEffect(() => setError(""), [audio.playback?.current_queue_item_id]);
  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "播放操作失败，请重试");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="npTransport" aria-busy={busy}>
      <IconButton className="transportButton primaryTransport" disabled={busy || queueEmpty}
        label={playLabel} onClick={() => run(audio.playPause)}>
        {audio.playback?.is_playing ? <Pause /> : <Play />}
      </IconButton>
      <IconButton className="transportButton" disabled={busy || queueEmpty}
        label="下一首" onClick={() => run(audio.next)}><SkipForward /></IconButton>
      {error && <span className="transportError" role="alert">{error}</span>}
    </div>
  );
}

const switchColor = "#24b568";

function SoundControls({ audio }: { audio: AudioController }) {
  const muteLabel = audio.volume > 0 ? "静音" : "恢复音量";
  const normalizerTitle = audio.normalizerEnabled
    ? audio.normalizerState === "active"
      ? "本机动态音量均衡已应用"
      : audio.normalizerState === "metadata"
        ? "服务端响度均衡已应用"
        : audio.normalizerState === "pending"
          ? "正在等待服务端分析响度"
          : "服务端响度均衡不可用"
    : "音量均衡";
  return (
    <div className="soundSettings">
      <Switch size="md" color={switchColor} labelSide="left" label="本机播放" description="关闭后仍可点歌和控制房间"
        checked={audio.playEnabled} onChange={audio.setPlayEnabled} />
      <div className="soundVolume">
        <IconButton className="soundMute" label={muteLabel}
          disabled={!audio.playEnabled} onClick={audio.toggleMute}>
          {audio.volume > 0 ? <Volume2 /> : <VolumeX />}
        </IconButton>
        <Slider label="音量" min={0} max={100} value={audio.volume} disabled={!audio.playEnabled} onChange={audio.setVolume} />
        <span className="soundVolumeValue">{audio.volume}%</span>
      </div>
      <Switch size="md" color={switchColor} labelSide="left" label="音量均衡"
        description={audio.normalizerEnabled ? normalizerTitle : undefined}
        checked={audio.normalizerEnabled} onChange={audio.setNormalizerEnabled} />
    </div>
  );
}

function Ambient({ audio }: { audio: AudioController }) {
  const src = audio.track ? trackCoverSrc(audio.track) : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div className="npVisualClip" aria-hidden="true">
      {!src || src === failedSrc
        ? <div className="npAmbient fallback" />
        : <img className="npAmbient" src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />}
    </div>
  );
}

export function NowPlayingDock({ audio, queueEmpty }: PlayerProps) {
  return (
    <footer className="nowPlayingDock glassPanel">
      <Ambient audio={audio} />
      <TrackIdentity audio={audio} queueEmpty={queueEmpty} />
      <Transport audio={audio} queueEmpty={queueEmpty} />
      <Progress audio={audio} />
      <GlassPopover tempo="quick">
        <GlassPopoverTrigger data-glass-fill="" className="iconButton soundToggle" title="本机声音设置" aria-label="本机声音设置">
          {audio.playEnabled && audio.volume > 0 ? <Volume2 /> : <VolumeX />}
          <span>{audio.playEnabled ? `${audio.volume}%` : "仅点歌"}</span>
        </GlassPopoverTrigger>
        <GlassPopoverContent initialFocus="content" over="edge" side="top" align="end" sideOffset={12} className="soundMenu" aria-label="本机声音设置">
          <SoundControls audio={audio} />
        </GlassPopoverContent>
      </GlassPopover>
    </footer>
  );
}

export function MiniPlayer({ audio, queueEmpty, onOpen }: PlayerProps & { onOpen: () => void }) {
  return (
    <section className="miniPlayer glassPanel">
      <Ambient audio={audio} />
      <button className="miniPlayerMain" onClick={onOpen} aria-haspopup="dialog" title="展开播放器" aria-label="展开播放器">
        <TrackIdentity audio={audio} queueEmpty={queueEmpty} />
        {!audio.playEnabled && <span className="orderOnly">仅点歌</span>}
      </button>
      <Transport audio={audio} queueEmpty={queueEmpty} />
      <div className="npProgressCompact" role="progressbar" aria-label="播放进度" aria-valuenow={Math.round(audio.progressRatio * 100)}>
        <span style={{ width: `${audio.progressRatio * 100}%` }} />
      </div>
    </section>
  );
}

export function PlayerSheet({ audio, queueEmpty, onClose }: PlayerProps & { onClose: () => void }) {
  useDialogViewportLock();
  return (
    <GlassDialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <GlassDialogContent className="playerSheet" tint={0.85} blur={24}>
        <Ambient audio={audio} />
        <div className="playerSheetContent">
          <div className="sheetHeader">
            <IconButton label="关闭播放器" onClick={onClose}><ChevronDown /></IconButton>
            <GlassDialogTitle>{queueEmpty ? "播放器" : "正在播放"}</GlassDialogTitle>
          </div>
          <TrackIdentity audio={audio} queueEmpty={queueEmpty} />
          <Progress audio={audio} />
          <Transport audio={audio} queueEmpty={queueEmpty} />
          <section className="localSoundCard">
            <SoundControls audio={audio} />
          </section>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
