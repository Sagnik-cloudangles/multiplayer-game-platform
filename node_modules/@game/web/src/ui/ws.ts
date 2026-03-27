import { io, type Socket } from "socket.io-client";

export type ServerToClientEvents = {
  "auth.hello": (payload: { userId: string; name: string }) => void;
  "lobby.state": (payload: { lobby: any }) => void;
  "chat.message": (payload: { lobbyId: string; msg: any }) => void;
  "game.started": (payload: { lobbyId: string; sessionId: string; gameId: string }) => void;
  "game.state.user": (payload: { sessionId: string; userId: string; serverSeq: number; state: any }) => void;
};

export type ClientToServerEvents = {
  "lobby.create": (payload: { gameId?: string | null }, ack: (res: any) => void) => void;
  "lobby.join": (payload: { code: string }, ack: (res: any) => void) => void;
  "lobby.setGame": (payload: { lobbyId: string; gameId: string | null }, ack: (res: any) => void) => void;
  "lobby.setRoles": (payload: { lobbyId: string; activePlayerUserIds: string[] }, ack: (res: any) => void) => void;
  "lobby.ready": (payload: { lobbyId: string; ready: boolean }, ack: (res: any) => void) => void;
  "lobby.start": (payload: { lobbyId: string }, ack: (res: any) => void) => void;
  "chat.send": (payload: { lobbyId: string; text: string }, ack: (res: any) => void) => void;
  "lobby.get": (payload: { lobbyId: string }, ack: (res: any) => void) => void;
  "game.join": (payload: { sessionId: string }, ack: (res: any) => void) => void;
  "game.action": (payload: { sessionId: string; clientSeq: number; expectedServerSeq: number; action: any }, ack: (res: any) => void) => void;
};

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

export function resetSocket() {
  if (socket) {
    try {
      socket.removeAllListeners();
      socket.disconnect();
    } catch {
      // ignore
    }
  }
  socket = null;
}

function serverUrl() {
  // Supports opening the web UI via LAN IP (Vite “Network” URL) while still
  // connecting the socket to the same host.
  //
  // Optional override:
  //   VITE_SERVER_URL=http://localhost:3001
  const override = (import.meta as any).env?.VITE_SERVER_URL as string | undefined;
  if (override) return override;
  return `${window.location.protocol}//${window.location.hostname}:3001`;
}

export function waitForConnect(s: Socket, timeoutMs = 6000) {
  if (s.connected) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => {
      cleanup();
      reject(new Error("Socket connect timed out"));
    }, timeoutMs);

    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onErr = (err: any) => {
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err ?? "Socket connect error")));
    };

    const cleanup = () => {
      window.clearTimeout(t);
      s.off("connect", onConnect);
      s.off("connect_error", onErr);
    };

    s.once("connect", onConnect);
    s.once("connect_error", onErr);
  });
}

export function emitWithAck<TRes = any>(
  s: Socket,
  event: string,
  payload: any,
  timeoutMs = 8000,
): Promise<TRes> {
  return new Promise<TRes>((resolve) => {
    let done = false;
    const t = window.setTimeout(() => {
      if (done) return;
      done = true;
      resolve({ ok: false, error: "Request timed out" } as any);
    }, timeoutMs);

    s.emit(event as any, payload as any, (res: TRes) => {
      if (done) return;
      done = true;
      window.clearTimeout(t);
      resolve(res);
    });
  });
}

export function getSocket(name: string) {
  if (socket) return socket;
  const storedUserId = localStorage.getItem("userId");
  const token = localStorage.getItem("accessToken");
  socket = io(serverUrl(), {
    transports: ["websocket"],
    auth: { name, userId: storedUserId ?? undefined, token: token ?? undefined },
  });

  socket.on("auth.hello", (p) => {
    if (p?.userId) localStorage.setItem("userId", p.userId);
  });
  return socket;
}
