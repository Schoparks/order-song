import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassButton, GlassTabs } from "./glass";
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
        <GlassButton className="scrollTopButton" aria-label="返回列表顶部" onClick={() => ref.current?.scrollTo({ top: 0, behavior: "smooth" })}>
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
      <GlassDialogContent className={`dialogCard ${className}`} aria-busy={busy || undefined}>
        <div className="sheetHeader">
          <GlassDialogTitle>{title}</GlassDialogTitle>
          {dismissible && <GlassButton className="iconButton" aria-label={`关闭${title}`} onClick={closeDialog} disabled={busy}><X /></GlassButton>}
        </div>
        {children}
      </GlassDialogContent>
    </GlassDialog>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmText = "确认",
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmText?: string;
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
        <GlassButton className="glassButton" onClick={onCancel} disabled={isBusy}>取消</GlassButton>
        <GlassButton material="tinted" className="bg-red-600 text-white dangerButton" onClick={() => { void handleConfirm(); }} disabled={isBusy}>{isBusy ? "处理中" : confirmText}</GlassButton>
      </div>
    </CardDialog>
  );
}

export function trackCoverSrc(track: Track): string | null {
  if (!track.cover_url) return null;
  if (track.source === "bilibili") {
    if (track.cover_url.startsWith("//")) return `https:${track.cover_url}`;
    return track.cover_url.replace(/^http:\/\//i, "https://");
  }
  return track.cover_url;
}

export function TrackCover({ track }: { track: Track }) {
  const [failed, setFailed] = useState(false);
  const src = trackCoverSrc(track);
  if (!src || failed) return <div className="cover placeholder"><Music2 /></div>;
  return (
    <img
      className="cover"
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy={track.source === "bilibili" ? "no-referrer" : undefined}
      onError={() => setFailed(true)}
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
