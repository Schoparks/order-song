import { GlassButton, GlassInput } from "./glass";
import { useState, type RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AudioLines, ChevronRight, LoaderCircle, LockKeyhole, LogOut, MoreHorizontal, Pause, Plus, Search, Settings, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { api } from "../lib/api";
import { beginMobileKeyboardDismissal, settleMobileViewportBeforeRouteChange } from "../hooks/useStableViewportHeight";
import { GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem } from "./liquid-glass/glass-menu";
import { MusicMark, Soundscape } from "./MusicArtwork";
import { IconButton } from "./IconButton";
import { Input } from "@ui-sdk/react/input";
import type { LoginOut, Room, UserPublic } from "../types";
import { EmptyState, trackCoverSrc } from "./common";

export function avatarTone(value: string): number {
  return Array.from(value).reduce((total, char) => total + char.charCodeAt(0), 0) % 6;
}

export function InitialAvatar({ name, small = false }: { name: string; small?: boolean }) {
  return <span className={`initialAvatar tone${avatarTone(name)} ${small ? "small" : ""}`} aria-hidden="true">{Array.from(name.trim())[0]?.toUpperCase() || "?"}</span>;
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
    if (busy) return;
    if (!username.trim() || !password) {
      onHint("请输入用户名和密码");
      return;
    }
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
      <Soundscape />
      <form className="signInForm" onSubmit={(event) => { event.preventDefault(); void submit("login"); }}>
        <header><MusicMark /><h1>order-song</h1></header>
        <div className="signInFields">
          <label>
            <UserRound aria-hidden="true" />
            <Input id="sign-in-user" aria-label="用户名" value={username} onValueChange={setUsername} placeholder="用户名" autoComplete="username" />
          </label>
          <label>
            <LockKeyhole aria-hidden="true" />
            <Input id="sign-in-password" type="password" aria-label="密码" value={password} onValueChange={setPassword} placeholder="密码" autoComplete="current-password" />
          </label>
        </div>
        {hint && <p className="hintText" role="status">{hint}</p>}
        <div className="signInActions">
          <GlassButton className="primaryButton" size="lg" type="submit" material="tinted" disabled={!!busy}>
            {busy === "login" ? "登录中…" : "登录"}
          </GlassButton>
          <button type="button" disabled={!!busy} onClick={() => submit("register")}>{busy === "register" ? "注册中…" : "注册"}</button>
        </div>
      </form>
    </main>
  );
}

function RoomArtwork({ room }: { room: Room }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const track = room.now_playing;
  const src = track && trackCoverSrc(track);
  return (
    <span className={`roomTileCover art${room.id % 5}`}>
      {src && src !== failedSrc
        ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onLoad={() => setFailedSrc(null)} onError={() => setFailedSrc(src)} />
        : <span className="vinyl" aria-hidden="true" />}
      {track && (
        <span className="roomPlaybackState">
          {track.is_playing ? <><AudioLines />播放中</> : <><Pause />已暂停</>}
        </span>
      )}
    </span>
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
      <header className="roomHeader">
        <div className="roomBrand"><MusicMark />order-song</div>
        <div className="roomHeaderActions">
          {me?.is_admin && <IconButton label="管理端" onClick={onOpenAdmin}><ShieldCheck /></IconButton>}
          <IconButton label="退出登录" onClick={onLogout}><LogOut /></IconButton>
          <button
            ref={accountButtonRef}
            className="accountButton"
            aria-label="账户设置"
            title="账户设置"
            aria-haspopup="dialog"
            aria-expanded={accountOpen}
            aria-controls="account-popover"
            onClick={onOpenAccount}
          ><InitialAvatar name={me?.username || "?"} /><span>{me?.username}</span><Settings /></button>
        </div>
      </header>
      <div className="roomToolbar">
        <h1>点歌房</h1>
        <form className="roomComposer" onSubmit={(event) => {
          event.preventDefault();
          if (!createRoom.isPending && joiningRoomId === null) createRoom.mutate();
        }}>
          <GlassInput clearable={false} className="w-full songField" aria-label="房间名称（可为空）" value={name} onValueChange={setName} placeholder="房间名称（选填）" />
          <GlassButton type="submit" material="tinted" className="primaryButton createRoomButton"
            title="创建并进入" aria-label={createRoom.isPending ? "创建中" : "创建并进入"}
            aria-busy={createRoom.isPending} disabled={createRoom.isPending || joiningRoomId !== null}>
            {createRoom.isPending ? <LoaderCircle className="busyIcon" /> : <Plus />}
          </GlassButton>
        </form>
      </div>
      {(joinError || createRoom.error) && (
        <p className="actionError" role="alert">{joinError || (createRoom.error instanceof Error ? createRoom.error.message : "创建房间失败")}</p>
      )}
      <section className="roomGrid">
        {loading && <EmptyState title="正在加载房间" />}
        {!loading && !rooms.length && <EmptyState title="暂无房间" meta="创建一个房间开始点歌。" />}
        {rooms.map((room) => (
          <button
            key={room.id}
            className="roomTile glassPanel"
            disabled={joiningRoomId !== null || createRoom.isPending}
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
            <RoomArtwork room={room} />
            <span className="roomTileBody">
              <span className="roomTileHeading">
                <strong>{joiningRoomId === room.id ? "加入中…" : room.name}</strong>
                <span className="roomIndex">#{room.id}</span>
              </span>
              <span className="roomNowPlaying">{room.now_playing ? `${room.now_playing.title}${room.now_playing.artist ? ` · ${room.now_playing.artist}` : ""}` : "还没有人点歌"}</span>
              <span className="roomMembers">
                <span className="avatarStack">{room.member_names?.slice(0, 4).map((name) => <InitialAvatar key={name} name={name} small />)}</span>
                {room.member_count || 0} 人
                <ChevronRight />
              </span>
            </span>
          </button>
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
    <header className="topBar">
      <div className="roomIdentity">
        <h1 title={roomName}>{roomName}</h1>
        <span className={`roomConnection ${connectionState}`} role="status">
          <span className="connectionDot" />
          <span>{connectionState === "connected" ? "已连接" : connectionState === "offline" ? "离线" : "重连中"}</span>
        </span>
      </div>
      <div className="topActions">
        <button className={`avatarStackButton ${membersOpen ? "active" : ""}`} title="房间成员" aria-label={`查看 ${members.length} 位房间成员`} aria-haspopup="dialog" aria-controls="members-popover" aria-expanded={membersOpen} onClick={onToggleMembers}>
          <span className="avatarStack">{members.slice(0, 4).map((member) => <InitialAvatar key={member.id} name={member.username} small />)}</span>
          <span className="memberCount">{members.length}</span>
        </button>
        <GlassButton
          className="iconButton searchButton"
          title="搜索歌曲"
          aria-label="搜索歌曲"
          aria-haspopup="dialog"
          aria-expanded={searchOpen}
          aria-controls="search-overlay"
          onClick={onSearch}
        ><Search /></GlassButton>
        <GlassMenu open={roomMenuOpen} onOpenChange={onRoomMenuChange}>
          <GlassMenuTrigger ref={roomMenuButtonRef} data-glass-fill="" className="roomMenuTrigger" aria-label="房间与账户菜单" title="房间与账户菜单"><MoreHorizontal /></GlassMenuTrigger>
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
