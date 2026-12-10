import { GlassButton, GlassInput } from "./glass";
import { useState, type RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut, MoreHorizontal, Music2, Plus, Search, Settings, ShieldCheck, UsersRound } from "lucide-react";
import { api } from "../lib/api";
import { beginMobileKeyboardDismissal, settleMobileViewportBeforeRouteChange } from "../hooks/useStableViewportHeight";
import { GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem } from "./liquid-glass/glass-menu";
import { GlassBadge } from "./liquid-glass/glass-badge";
import type { LoginOut, Room, UserPublic } from "../types";
import { EmptyState } from "./common";

export function avatarTone(value: string): number {
  return Array.from(value).reduce((total, char) => total + char.charCodeAt(0), 0) % 6;
}

export function InitialAvatar({ name, small = false }: { name: string; small?: boolean }) {
  return <span className={`initialAvatar tone${avatarTone(name)} ${small ? "small" : ""}`} aria-hidden="true">{name.trim().slice(0, 1).toUpperCase() || "?"}</span>;
}

export function AuthView({
  hint,
  onHint,
  onLogin,
}: {
  hint: string;
  onHint: (message: string) => void;
  onLogin: (out: LoginOut) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"login" | "register" | null>(null);

  async function submit(kind: "login" | "register") {
    if (!username.trim() || !password) return;
    beginMobileKeyboardDismissal();
    setBusy(kind);
    onHint("");
    try {
      if (kind === "register") {
        await api("/api/auth/register", { method: "POST", json: { username: username.trim(), password } });
        onHint("注册成功，请登录");
        return;
      }
      const out = await api<LoginOut>("/api/auth/login", {
        method: "POST",
        json: { username: username.trim(), password },
      });
      await settleMobileViewportBeforeRouteChange();
      onLogin(out);
    } catch (error) {
      onHint(error instanceof Error ? error.message : "操作失败");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="authScene">
      <form className="signInForm" onSubmit={(event) => { event.preventDefault(); void submit("login"); }}>
        <div aria-hidden="true" className="signInGrid" />
        <header><Music2 aria-hidden="true" /><h1>order-song</h1></header>
        <div className="signInFields">
          <label htmlFor="sign-in-user">用户名</label>
          <GlassInput id="sign-in-user" size="lg" className="w-full" clearable={false} value={username} onValueChange={setUsername} placeholder="请输入用户名" autoComplete="username" />
          <label htmlFor="sign-in-password">密码</label>
          <GlassInput id="sign-in-password" size="lg" className="w-full" clearable={false} type="password" value={password} onValueChange={setPassword} placeholder="请输入密码" autoComplete="current-password" />
        </div>
        <div className="signInActions">
          <GlassButton size="lg" type="submit" material="tinted" className="bg-[#007AFF] text-white" disabled={!!busy}>{busy === "login" ? "登录中" : "登录"}</GlassButton>
          <GlassButton size="lg" disabled={!!busy} onClick={() => submit("register")}>{busy === "register" ? "注册中" : "注册"}</GlassButton>
        </div>
        {hint && <p className="hintText" role="status">{hint}</p>}
      </form>
    </main>
  );
}

export function RoomView({
  token,
  me,
  rooms,
  loading,
  accountOpen,
  accountButtonRef,
  onOpenAccount,
  onOpenAdmin,
  onLogout,
  onEnter,
}: {
  token: string;
  me?: UserPublic;
  rooms: Room[];
  loading: boolean;
  accountOpen: boolean;
  accountButtonRef: RefObject<HTMLButtonElement | null>;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
  onEnter: (roomId: number) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [joiningRoomId, setJoiningRoomId] = useState<number | null>(null);
  const [joinError, setJoinError] = useState("");
  const createRoom = useMutation({
    mutationFn: () => api<Room>("/api/rooms", { method: "POST", token, json: { name: name.trim() || null } }),
    onSuccess: (room) => onEnter(room.id),
  });

  return (
    <main className="roomScene">
      <header className="roomHeader glassPanel">
        <div>
          <span className="eyebrow">欢迎回来</span>
          <h1>{me?.username || "order-song"}</h1>
        </div>
        <div className="roomHeaderActions">
          <GlassButton
            ref={accountButtonRef}
            className={`iconTextButton ${accountOpen ? "active" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={accountOpen}
            aria-controls="account-popover"
            onClick={onOpenAccount}
          ><Settings />账户设置</GlassButton>
          {me?.is_admin && <GlassButton className="iconTextButton" onClick={onOpenAdmin}><ShieldCheck />管理端</GlassButton>}
          <GlassButton className="iconTextButton" onClick={onLogout}><LogOut />退出</GlassButton>
        </div>
      </header>
      <section className="roomComposer glassPanel">
        <label className="fieldLabel"><span>房间名称（可为空）</span><GlassInput clearable={false} className="w-full songField" value={name} onValueChange={setName} placeholder="例如：周末歌房" /></label>
        <GlassButton material="tinted" className="primaryButton bg-[#007AFF] text-white" onClick={() => createRoom.mutate()} disabled={createRoom.isPending}>
          <Plus />{createRoom.isPending ? "创建中" : "创建并进入"}
        </GlassButton>
      </section>
      {(joinError || createRoom.error) && (
        <p className="actionError" role="alert">{joinError || (createRoom.error instanceof Error ? createRoom.error.message : "创建房间失败")}</p>
      )}
      <section className="roomGrid">
        {loading && <EmptyState title="正在加载房间" />}
        {!loading && !rooms.length && <EmptyState title="暂无房间" meta="创建一个房间开始点歌。" />}
        {rooms.map((room) => (
          <GlassButton
            key={room.id}
            className="roomTile glassPanel"
            disabled={joiningRoomId !== null}
            onClick={async () => {
              setJoinError("");
              setJoiningRoomId(room.id);
              try {
                await api(`/api/rooms/${room.id}/join`, { method: "POST", token });
                queryClient.invalidateQueries({ queryKey: ["rooms", token] });
                onEnter(room.id);
              } catch (error) {
                setJoinError(error instanceof Error ? error.message : "加入房间失败");
              } finally {
                setJoiningRoomId(null);
              }
            }}
          >
            <div className="roomTileCover">
              {room.now_playing?.cover_url
                ? <img src={room.now_playing.cover_url} alt="" referrerPolicy="no-referrer" />
                : <Music2 />}
              <GlassBadge className={`roomPlaybackState ${room.now_playing?.is_playing ? "playing" : ""}`}>{room.now_playing ? (room.now_playing.is_playing ? "播放中" : "已暂停") : "等待开场"}</GlassBadge>
            </div>
            <div className="roomTileBody">
              <span className="roomIndex">#{room.id}</span>
              <strong>{joiningRoomId === room.id ? "加入中…" : room.name}</strong>
              <span className="roomNowPlaying">{room.now_playing ? `${room.now_playing.title}${room.now_playing.artist ? ` · ${room.now_playing.artist}` : ""}` : "还没有人点歌"}</span>
              <div className="roomMembers"><span className="avatarStack">{(room.member_names || []).slice(0, 4).map((name) => <InitialAvatar key={name} name={name} small />)}</span><span>{room.member_count || 0} 人</span></div>
            </div>
          </GlassButton>
        ))}
      </section>
    </main>
  );
}

export function TopBar({
  roomName,
  username,
  members,
  connectionState,
  roomMenuOpen,
  membersOpen,
  searchOpen,
  roomMenuButtonRef,
  onToggleUserMenu,
  onToggleMembers,
  onSearch,
  onRoomMenuChange,
  onLeaveRequest,
}: {
  roomName: string;
  username: string;
  members: Array<{ id: number; username: string }>;
  connectionState: "connected" | "reconnecting" | "offline";
  roomMenuOpen: boolean;
  membersOpen: boolean;
  searchOpen: boolean;
  roomMenuButtonRef: RefObject<HTMLButtonElement | null>;
  onToggleUserMenu: () => void;
  onToggleMembers: () => void;
  onSearch: () => void;
  onRoomMenuChange: (open: boolean) => void;
  onLeaveRequest: () => void;
}) {
  return (
    <header className="topBar glassPanel">
      <div className="roomIdentity">
        <div><span className={`connectionDot ${connectionState}`} /><span className="eyebrow">{connectionState === "connected" ? "已连接" : connectionState === "offline" ? "离线" : "重连中"}</span></div>
        <strong>{roomName}</strong>
      </div>
      <div className="topActions">
        <GlassButton className={`avatarStackButton ${membersOpen ? "active" : ""}`} aria-label={`查看 ${members.length} 位房间成员`} aria-haspopup="dialog" aria-controls="members-popover" aria-expanded={membersOpen} onClick={onToggleMembers}>
          <span className="avatarStack">{members.slice(0, 4).map((member) => <InitialAvatar key={member.id} name={member.username} small />)}</span>
          <span className="memberCount">{members.length}</span>
        </GlassButton>
        <GlassButton
          className="pillButton searchButton"
          aria-label="搜索歌曲"
          aria-haspopup="dialog"
          aria-expanded={searchOpen}
          aria-controls="search-overlay"
          onClick={onSearch}
        ><Search /><span>搜索</span></GlassButton>
        <GlassMenu open={roomMenuOpen} onOpenChange={onRoomMenuChange}>
          <GlassMenuTrigger ref={roomMenuButtonRef} className="w-12 px-0" aria-label="房间与账户菜单"><MoreHorizontal /></GlassMenuTrigger>
          <GlassMenuContent align="end" className="songMenu" aria-label="房间与账户菜单">
            <div data-glass-item="" className="roomMenuUser"><InitialAvatar name={username} /><span><strong>{username}</strong><small>当前账户</small></span></div>
            <GlassMenuItem onSelect={onToggleMembers}><UsersRound />房间成员 <small>{members.length}</small></GlassMenuItem>
            <GlassMenuItem onSelect={onToggleUserMenu}><Settings />账户设置</GlassMenuItem>
            <GlassMenuItem destructive onSelect={onLeaveRequest}><LogOut />退出房间</GlassMenuItem>
          </GlassMenuContent>
        </GlassMenu>
      </div>
    </header>
  );
}
