import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassButton, GlassTabs } from "./glass";
import { IconButton } from "./IconButton";
import { ArrowUp, Music2, X } from "lucide-react";
import { blurActiveElement, useDialogViewportLock } from "../hooks/useStableViewportHeight";
import type { Track } from "../types";

export function ScrollArea({ children, className = "", resetKey }: { children: ReactNode; className?: string; resetKey?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const onScroll = () => setShowTop(node.scrollTop > 280);
    onScroll();
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  return (
    <div className={`scrollShell ${className}`}>
      <div ref={ref} className="scrollArea">
        {children}
      </div>
      {showTop && (
        <GlassButton className="scrollTopButton" aria-label="返回列表顶部" title="返回列表顶部" onClick={() => ref.current?.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        })}>
          <ArrowUp />
        </GlassButton>
      )}
    </div>
  );
}

export function CardDialog({
  title,
  children,
  onClose,
  busy = false,
  dismissible = true,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  dismissible?: boolean;
  className?: string;
}) {
  useDialogViewportLock();
  const canDismiss = dismissible && !busy;
  function closeDialog() {
    if (!canDismiss) return;
    blurActiveElement();
    onClose();
  }
  return (
    <GlassDialog open dismissible={canDismiss} onOpenChange={(open) => { if (!open) closeDialog(); }}>
      <GlassDialogContent tint={0.87} blur={18} dim={0.22} className={`dialogCard ${className}`} aria-busy={busy || undefined}>
        <div className="dialogContent">
          <div className="sheetHeader">
            <GlassDialogTitle>{title}</GlassDialogTitle>
            {dismissible && <IconButton label={`关闭${title}`} onClick={closeDialog} disabled={busy}><X /></IconButton>}
          </div>
          {children}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmText = "确认",
  destructive = true,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmText?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const isBusy = !!busy || pending;

  const handleConfirm = useCallback(async () => {
    if (isBusy) return;
    setPending(true);
    setError("");
    try {
      await onConfirm();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败，请重试");
    } finally {
      setPending(false);
    }
  }, [isBusy, onConfirm]);

  return (
    <CardDialog title={title} onClose={onCancel} busy={isBusy}>
      <p className="dialogMessage">{message}</p>
      {error && <p className="actionError" role="alert">{error}</p>}
      <div className="dialogActions">
        <button type="button" className="glassButton" onClick={onCancel} disabled={isBusy}>取消</button>
        <GlassButton material="tinted" className={destructive ? "dangerButton" : "primaryButton"} onClick={() => { void handleConfirm(); }} disabled={isBusy}>{isBusy ? "处理中" : confirmText}</GlassButton>
      </div>
    </CardDialog>
  );
}

export function trackCoverSrc(track: Pick<Track, "source" | "cover_url">): string | null {
  if (!track.cover_url) return null;
  if (track.source === "bilibili") {
    if (track.cover_url.startsWith("//")) return `https:${track.cover_url}`;
    return track.cover_url.replace(/^http:\/\//i, "https://");
  }
  return track.cover_url;
}

export function TrackCover({ track }: { track: Track }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = trackCoverSrc(track);
  if (!src || src === failedSrc) return <div className="cover placeholder" aria-hidden="true"><Music2 /></div>;
  return (
    <img
      className="cover"
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy={track.source === "bilibili" ? "no-referrer" : undefined}
      onLoad={() => setFailedSrc(null)}
      onError={() => setFailedSrc(src)}
    />
  );
}

export function SegmentedTabs({
  value,
  items,
  onChange,
  className = "",
  label = "切换视图",
}: {
  value: string;
  items: Array<{ value: string; label: string; icon?: ReactNode }>;
  onChange: (value: string) => void;
  className?: string;
  label?: string;
}) {
  return <GlassTabs className={`songTabs ${className}`} aria-label={label} options={items} value={value} onValueChange={onChange} />;
}

export function EmptyState({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="emptyState">
      <Music2 />
      <strong>{title}</strong>
      {meta && <span>{meta}</span>}
    </div>
  );
}
