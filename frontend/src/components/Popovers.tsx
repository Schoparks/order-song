import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "./liquid-glass/glass-dialog";
import { GlassButton, GlassInput } from "./glass";
import { useCallback, useRef, useState, type RefObject } from "react";
import { LogOut, X } from "lucide-react";
import { api } from "../lib/api";
import { useAnchoredPopover } from "../hooks/useRoomChrome";
import { useDialogViewportLock } from "../hooks/useStableViewportHeight";
import type { UserPublic } from "../types";
import { EmptyState } from "./common";
import { InitialAvatar } from "./AuthRoom";

export function UserMenu({ token, user, anchorRef, onClose, onLogout, onUpdated }: { token: string; user?: UserPublic; anchorRef: RefObject<HTMLElement | null>; onClose: () => void; onLogout: () => void; onUpdated: () => void }) {
  useDialogViewportLock();
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(user?.username || "");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, setPending] = useState<"username" | "password" | null>(null);
  const popoverPosition = useAnchoredPopover(true, anchorRef, "below");
  const closeMenu = useCallback(() => {
    if (!pending) onClose();
  }, [onClose, pending]);


  async function saveUsername() {
    const username = name.trim();
    if (!username || pending) return;
    setPending("username");
    setNotice(null);
    try {
      await api("/api/me", { method: "PATCH", token, json: { username } });
      setNotice({ text: "用户名已更新", error: false });
      onUpdated();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "用户名更新失败", error: true });
    } finally {
      setPending(null);
    }
  }

  async function savePassword() {
    if (!oldPassword || !newPassword || pending) return;
    setPending("password");
    setNotice(null);
    try {
      await api("/api/me/password", { method: "PATCH", token, json: { old_password: oldPassword, new_password: newPassword } });
      setNotice({ text: "密码已更新", error: false });
      setOldPassword("");
      setNewPassword("");
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "密码更新失败", error: true });
    } finally {
      setPending(null);
    }
  }

  return (
    <GlassDialog open dismissible={!pending} onOpenChange={(open) => { if (!open) closeMenu(); }}>
      <GlassDialogContent id="account-popover" dim={0} className="popover accountPopover" style={popoverPosition}
        aria-busy={!!pending || undefined} initialFocus={() => nameInputRef.current} finalFocus={() => anchorRef.current}>
        <div className="sheetHeader">
          <GlassDialogTitle>账户设置</GlassDialogTitle>
          <GlassButton className="iconButton" aria-label="关闭账户菜单" onClick={closeMenu} disabled={!!pending}><X /></GlassButton>
        </div>
        <form className="miniForm" onSubmit={(event) => { event.preventDefault(); void saveUsername(); }}>
          <label className="fieldLabel"><span>新用户名</span><GlassInput clearable={false} className="w-full songField" ref={nameInputRef} value={name} onValueChange={setName} placeholder="输入新用户名" autoComplete="username" disabled={!!pending} /></label>
          <GlassButton type="submit" className="smallButton" disabled={!!pending || !name.trim()}>{pending === "username" ? "保存中…" : "保存用户名"}</GlassButton>
        </form>
        <form className="miniForm" onSubmit={(event) => { event.preventDefault(); void savePassword(); }}>
          <label className="fieldLabel"><span>旧密码</span><GlassInput clearable={false} className="w-full songField" type="password" value={oldPassword} onValueChange={setOldPassword} placeholder="输入旧密码" autoComplete="current-password" disabled={!!pending} /></label>
          <label className="fieldLabel"><span>新密码</span><GlassInput clearable={false} className="w-full songField" type="password" value={newPassword} onValueChange={setNewPassword} placeholder="输入新密码" autoComplete="new-password" disabled={!!pending} /></label>
          <GlassButton type="submit" className="smallButton" disabled={!!pending || !oldPassword || !newPassword}>{pending === "password" ? "保存中…" : "保存密码"}</GlassButton>
        </form>
        {notice && <p className={notice.error ? "actionError" : "hintText"} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
        <GlassButton material="tinted" className="bg-red-600 text-white dangerButton wide" onClick={onLogout} disabled={!!pending}><LogOut />退出登录</GlassButton>
      </GlassDialogContent>
    </GlassDialog>
  );
}

export function MembersPanel({ members, loading, onClose }: { members: Array<{ id: number; username: string }>; loading: boolean; onClose: () => void }) {
  useDialogViewportLock();
  return (
    <GlassDialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <GlassDialogContent id="members-popover" dim={0} className="popover membersPopover">
        <div className="sheetHeader">
          <GlassDialogTitle>房间成员</GlassDialogTitle>
          <GlassButton className="iconButton" aria-label="关闭成员列表" onClick={onClose}><X /></GlassButton>
        </div>
        {loading && <EmptyState title="加载中" />}
        {!loading && !members.length && <EmptyState title="暂无成员" />}
        {members.map((member) => <div className="memberRow" key={member.id}><InitialAvatar name={member.username} small />{member.username}</div>)}
      </GlassDialogContent>
    </GlassDialog>
  );
}
