import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassButton, Slider, Switch } from "./glass";
import { Music2, Pause, Play, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { GlassPopover, GlassPopoverTrigger, GlassPopoverContent } from "./liquid-glass/glass-popover";
import { useAudioController } from "../hooks/useAudioController";
import { createProgressSeekCoordinator, type ProgressSeekCoordinator } from "../hooks/progressSeek";
import { useDialogViewportLock } from "../hooks/useStableViewportHeight";
import { TrackCover, trackCoverSrc } from "./common";

type AudioController = ReturnType<typeof useAudioController>;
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

function Progress({ audio, compact = false }: { audio: AudioController; compact?: boolean }) {
  const seek = useProgressSeek(audio);
  if (compact) {
    return <div className="npProgressCompact" role="progressbar" aria-label="播放进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(audio.progressRatio * 100)}><span style={{ width: `${audio.progressRatio * 100}%` }} /></div>;
  }
  return (
    <div className="npProgress">
      <div onPointerDownCapture={(event) => { if (event.button === 0 && event.isPrimary) seek.begin(); }}
        onPointerCancel={seek.cancel} onLostPointerCapture={seek.finish} onBlur={seek.finish}
        onKeyDownCapture={seek.onKeyDown} onKeyUp={seek.onKeyUp}>
        <Slider label="播放进度" min={0} max={1000} value={Math.round(audio.progressRatio * 1000)} onChange={seek.preview} />
      </div>
      <span>{audio.currentTimeLabel} / {audio.durationLabel}</span>
    </div>
  );
}

function TrackIdentity({ audio, large = false }: { audio: AudioController; large?: boolean }) {
  return (
    <div className={`npIdentity ${large ? "large" : ""}`}>
      {audio.track ? <TrackCover track={audio.track} /> : <div className="cover placeholder"><Music2 /></div>}
      <div className="npText">
        <strong>{audio.track?.title || "等待第一首歌"}</strong>
        <span>{audio.track ? `${audio.track.artist || "未知歌手"} · ${audio.track.source}` : "搜索并点一首喜欢的歌"}</span>
        {audio.audioError && <em role="alert">{audio.audioError}</em>}
        {audio.orderedBy?.username && <em>{audio.orderedBy.username} 点播</em>}
      </div>
    </div>
  );
}

function Transport({ audio }: { audio: AudioController }) {
  return (
    <div className="npTransport">
      <GlassButton material="tinted" className="transportButton bg-[#007AFF] text-white" aria-label={audio.playback?.is_playing ? "暂停" : "播放"} onClick={audio.playPause}>
        {audio.playback?.is_playing ? <Pause /> : <Play />}
      </GlassButton>
      <GlassButton className="transportButton" aria-label="下一首" onClick={audio.next}><SkipForward /></GlassButton>
    </div>
  );
}

const soundAccent = "#187a82";

function SoundControls({ audio }: { audio: AudioController }) {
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
      <Switch size="sm" color={soundAccent} labelSide="left" label="本机播放" description="关闭后仍可点歌和控制房间"
        checked={audio.playEnabled} onChange={audio.setPlayEnabled} />
      <div className="soundVolume">
        <span className="soundVolumeLabel">音量</span>
        <GlassButton size="sm" className="soundMute" aria-label={audio.volume > 0 ? "静音" : "恢复音量"}
          disabled={!audio.playEnabled} onClick={audio.toggleMute}>
          {audio.volume > 0 ? <Volume2 /> : <VolumeX />}
        </GlassButton>
        <Slider label="音量" color={soundAccent} min={0} max={100} value={audio.volume} disabled={!audio.playEnabled} onChange={audio.setVolume} />
        <span className="soundVolumeValue">{audio.volume}%</span>
      </div>
      <Switch size="sm" color={soundAccent} labelSide="left" label="音量均衡"
        description={audio.normalizerEnabled ? normalizerTitle : undefined}
        checked={audio.normalizerEnabled} onChange={audio.setNormalizerEnabled} />
    </div>
  );
}

function Ambient({ audio }: { audio: AudioController }) {
  const src = audio.track ? trackCoverSrc(audio.track) : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <div className="npVisualClip" aria-hidden="true">
      {!src || failed
        ? <div className="npAmbient fallback" />
        : <img className="npAmbient" src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    </div>
  );
}

export function NowPlayingDock({ audio }: { audio: AudioController }) {
  return (
    <footer className="nowPlayingDock glassPanel">
      <Ambient audio={audio} />
      <TrackIdentity audio={audio} />
      <div className="npCenter"><Progress audio={audio} /></div>
      <div className="npRight">
        <Transport audio={audio} />
        <GlassPopover>
          <GlassPopoverTrigger className="iconButton soundToggle" aria-label="本机声音设置">{audio.volume > 0 ? <Volume2 /> : <VolumeX />}</GlassPopoverTrigger>
          <GlassPopoverContent initialFocus="content" over="edge" side="top" align="end" sideOffset={12} className="soundMenu" aria-label="本机声音设置">
            <SoundControls audio={audio} />
          </GlassPopoverContent>
        </GlassPopover>
      </div>
    </footer>
  );
}

export function MiniPlayer({ audio, onOpen }: { audio: AudioController; onOpen: () => void }) {
  return (
    <section className="miniPlayer glassPanel">
      <GlassButton className="miniPlayerMain" onClick={onOpen} aria-haspopup="dialog" aria-label="展开播放器">
        <TrackIdentity audio={audio} />
      </GlassButton>
      <Transport audio={audio} />
      <Progress audio={audio} compact />
    </section>
  );
}

export function PlayerSheet({ audio, onClose }: { audio: AudioController; onClose: () => void }) {
  useDialogViewportLock();
  return (
    <GlassDialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <GlassDialogContent className="playerSheet">
        <Ambient audio={audio} />
        <div className="sheetHeader"><GlassDialogTitle>正在播放</GlassDialogTitle><GlassButton className="iconButton" aria-label="关闭播放器" onClick={onClose}><X /></GlassButton></div>
        <TrackIdentity audio={audio} large />
        <Progress audio={audio} />
        <Transport audio={audio} />
        <section className="localSoundCard">
          <SoundControls audio={audio} />
        </section>
      </GlassDialogContent>
    </GlassDialog>
  );
}
