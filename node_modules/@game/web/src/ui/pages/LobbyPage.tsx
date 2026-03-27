import React from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { emitWithAck, getSocket, waitForConnect } from "../ws";
import { ChessBoard } from "../games/ChessBoard";
import { CheckersBoard } from "../games/CheckersBoard";
import { TetrisWell } from "../games/TetrisWell";
import { SnakeBoard } from "../games/SnakeBoard";
import { PokerTable } from "../games/PokerTable";
import { LudoMini } from "../games/LudoMini";

type Lobby = {
  id: string;
  code: string;
  ownerUserId: string;
  gameId: string | null;
  members: Array<{ userId: string; name: string; role: "player" | "spectator"; ready: boolean }>;
  activePlayerUserIds: string[];
  constraints?: { needsRolePick?: boolean; is2pGame?: boolean };
};

export function LobbyPage() {
  const { lobbyId } = useParams();
  const auth = useAuth();
  const name = localStorage.getItem("name") ?? "Guest";
  const socket = React.useMemo(() => getSocket(name), [name]);

  const [me, setMe] = React.useState<{ userId: string; name: string } | null>(null);
  const [lobby, setLobby] = React.useState<Lobby | null>(null);
  const [chatText, setChatText] = React.useState("");
  const [chat, setChat] = React.useState<any[]>([]);

  const [session, setSession] = React.useState<{ sessionId: string; gameId: string; serverSeq: number; state: any } | null>(null);
  const [clientSeq, setClientSeq] = React.useState(0);

  // Safari / timing: server may emit `auth.hello` before listeners are registered.
  // Fall back to the authenticated user from global state.
  const effectiveMe = me ?? (auth.user ? { userId: auth.user.id, name: auth.user.name } : null);
  const myUserId = effectiveMe?.userId;

  React.useEffect(() => {
    const onHello = (p: any) => setMe(p);
    const onState = (p: any) => {
      if (p?.lobby?.id === lobbyId) setLobby(p.lobby);
    };
    const onChat = (p: any) => {
      if (p?.lobbyId !== lobbyId) return;
      setChat((c) => [...c, p.msg].slice(-200));
    };

    const onStarted = (p: any) => {
      if (p?.lobbyId !== lobbyId) return;
      // auto-join session
      socket.emit("game.join", { sessionId: p.sessionId }, (res: any) => {
        if (!res.ok) return;
        setSession({ sessionId: res.sessionId, gameId: res.gameId, serverSeq: res.serverSeq, state: res.state });
      });
    };

    const onStateUser = (p: any) => {
      if (!myUserId) return;
      if (!session?.sessionId || p?.sessionId !== session.sessionId) return;
      if (p.userId !== myUserId) return;
      setSession((s) => (s ? { ...s, serverSeq: p.serverSeq, state: p.state } : s));
    };
    socket.on("auth.hello", onHello);
    socket.on("lobby.state", onState);
    socket.on("chat.message", onChat);
    socket.on("game.started", onStarted);
    socket.on("game.state.user", onStateUser);
    return () => {
      socket.off("auth.hello", onHello);
      socket.off("lobby.state", onState);
      socket.off("chat.message", onChat);
      socket.off("game.started", onStarted);
      socket.off("game.state.user", onStateUser);
    };
  }, [socket, lobbyId, myUserId, session?.sessionId]);

  // Ensure we are actually joined to this lobby room (otherwise we won't receive lobby.state and cannot be host)
  React.useEffect(() => {
    if (!lobbyId) return;
    socket.emit("lobby.get", { lobbyId }, (res: any) => {
      if (res?.ok && res.lobby?.id === lobbyId) {
        setLobby(res.lobby);
        if (Array.isArray(res.chat) && res.chat.length) {
          setChat((existing) => {
            if (existing.length) return existing;
            return res.chat.map((m: any) => ({ id: m.id, userId: m.userId, name: m.name, text: m.text, ts: m.tsMs }));
          });
        }
      }
    });
  }, [socket, lobbyId]);

  async function setGame(gameId: string | null) {
    if (!lobbyId) return;
    await waitForConnect(socket);
    await emitWithAck(socket, "lobby.setGame", { lobbyId, gameId });
  }

  async function setRoles(activePlayerUserIds: string[]) {
    if (!lobbyId) return;
    await waitForConnect(socket);
    await emitWithAck(socket, "lobby.setRoles", { lobbyId, activePlayerUserIds });
  }

  async function setReady(ready: boolean) {
    if (!lobbyId) return;
    await waitForConnect(socket);
    await emitWithAck(socket, "lobby.ready", { lobbyId, ready });
  }

  async function sendChat() {
    if (!lobbyId) return;
    const text = chatText.trim();
    if (!text) return;
    setChatText("");
    await waitForConnect(socket);
    await emitWithAck(socket, "chat.send", { lobbyId, text });
  }

  async function startGame() {
    if (!lobbyId) return;
    await waitForConnect(socket);
    const res = await emitWithAck<any>(socket, "lobby.start", { lobbyId });
    if (!res.ok) return;
    const join = await emitWithAck<any>(socket, "game.join", { sessionId: res.sessionId });
    if (!join.ok) return;
    setSession({ sessionId: join.sessionId, gameId: join.gameId, serverSeq: join.serverSeq, state: join.state });
  }

  async function sendAction(action: any) {
    if (!session) return;
    const next = clientSeq + 1;
    setClientSeq(next);
    await waitForConnect(socket);
    const res = await emitWithAck<any>(socket, "game.action", {
      sessionId: session.sessionId,
      clientSeq: next,
      expectedServerSeq: session.serverSeq,
      action,
    });
    if (!res.ok && res.resync) {
      setSession((s) => (s ? { ...s, serverSeq: res.resync.serverSeq, state: res.resync.state } : s));
    }
  }

  const isHost = !!(effectiveMe && lobby && lobby.ownerUserId === effectiveMe.userId);
  const myMember = lobby?.members.find((m) => m.userId === effectiveMe?.userId);

  return (
    <div className="col">
      <div className="card col">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 700 }}>Lobby</div>
            <div className="muted">Invite code: {lobby?.code ?? "…"}</div>
          </div>
          <div className="muted">You: {effectiveMe?.name ?? "…"}</div>
        </div>

        <div className="row" style={{ flexWrap: "wrap" }}>
          <div className="muted">Game:</div>
          <select
            value={lobby?.gameId ?? ""}
            onChange={(e) => setGame(e.target.value ? e.target.value : null)}
            disabled={!isHost}
            style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "#0f1620", color: "var(--text)" }}
          >
            <option value="">(not selected)</option>
            <option value="chess">Chess (2 players)</option>
            <option value="checkers">Checkers (2 players)</option>
            <option value="poker">Poker (2 players)</option>
            <option value="ludo">Ludo (2–4 players)</option>
            <option value="snake">Snakes & Ladders (2–4 players)</option>
            <option value="tetris">Tetris</option>
          </select>
          {!isHost ? <span className="muted">(host selects)</span> : null}
        </div>

        {lobby?.constraints?.needsRolePick ? (
          <div className="card" style={{ borderColor: "color-mix(in srgb, var(--accent), var(--border) 30%)" }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Select 2 active players (others spectate)</div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              {lobby.members.map((m) => {
                const selected = lobby.activePlayerUserIds.includes(m.userId);
                const disabled = !isHost;
                return (
                  <button
                    key={m.userId}
                    disabled={disabled}
                    className={selected ? "primary" : ""}
                    onClick={() => {
                      const set = new Set(lobby.activePlayerUserIds);
                      if (set.has(m.userId)) set.delete(m.userId);
                      else {
                        if (set.size >= 2) return;
                        set.add(m.userId);
                      }
                      setRoles([...set]);
                    }}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
            <div className="muted" style={{ marginTop: 8 }}>
              Rules: spectators can watch and chat, but cannot send game actions.
            </div>
          </div>
        ) : null}

        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Members ({lobby?.members.length ?? 0}/4)</div>
            <div className="col" style={{ gap: 6 }}>
              {lobby?.members.map((m) => (
                <div key={m.userId} className="row" style={{ justifyContent: "space-between" }}>
                  <span>
                    {m.name} <span className="muted">({m.role})</span>
                  </span>
                  <span className="muted">{m.ready ? "ready" : "not ready"}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ width: 340 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Chat</div>
            <div className="card" style={{ height: 220, overflow: "auto", padding: 10 }}>
              {chat.map((m) => (
                <div key={m.id} style={{ marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}>{m.name}:</span> <span>{m.text}</span>
                </div>
              ))}
              {!chat.length ? <div className="muted">No messages yet.</div> : null}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <input style={{ flex: 1 }} value={chatText} onChange={(e) => setChatText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} />
              <button onClick={sendChat}>Send</button>
            </div>
          </div>
        </div>

        <div className="row">
          <button className={myMember?.ready ? "" : "primary"} onClick={() => setReady(!myMember?.ready)}>
            {myMember?.ready ? "Unready" : "Ready"}
          </button>
          <button className="primary" disabled={!isHost || !lobby?.gameId} onClick={startGame}>
            Start Game
          </button>
          <span className="muted">Session: {session ? `${session.gameId} / ${session.sessionId}` : "not started"}</span>
        </div>
      </div>

      {session ? (
        <div className="card col">
          <div style={{ fontWeight: 800 }}>Game (MVP UI)</div>
          <div className="muted">ServerSeq: {session.serverSeq}</div>

          {session.gameId === "chess" ? (
            <div className="col">
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button onClick={() => sendAction({ type: "newGame" })}>New Game</button>
              </div>
              <ChessBoard
                state={session.state}
                onMove={(m: any) => {
                  if (m?.promote) return sendAction({ type: "promote", payload: { toPieceType: m.promote } });
                  return sendAction({ type: "move", payload: m });
                }}
              />
            </div>
          ) : null}

          {session.gameId === "checkers" ? (
            <div className="col">
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button onClick={() => sendAction({ type: "newGame" })}>New Game</button>
              </div>
              <CheckersBoard state={session.state} onMove={(mv) => sendAction({ type: "move", payload: mv })} />
            </div>
          ) : null}

          {session.gameId === "ludo" ? (
            <div>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button onClick={() => sendAction({ type: "newGame" })}>New Game</button>
              </div>
              <LudoMini
                state={session.state}
                onRoll={() => sendAction({ type: "roll" })}
                onMove={(tokenId) => sendAction({ type: "move", payload: { tokenId } })}
              />
            </div>
          ) : null}

          {session.gameId === "snake" ? (
            <div>
              <div className="row">
                <button onClick={() => sendAction({ type: "roll" })}>Roll</button>
                <button onClick={() => sendAction({ type: "newGame" })}>New Game</button>
              </div>
              <SnakeBoard state={session.state} />
            </div>
          ) : null}

          {session.gameId === "poker" ? (
            <div>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button onClick={() => sendAction({ type: "newHand" })}>New Hand</button>
                {(["fold", "check", "call", "bet", "raise"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      sendAction({
                        type: "action",
                        payload: { type: t, payload: t === "bet" || t === "raise" ? { amount: 20 } : {} },
                      })
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>
              <PokerTable state={session.state} />
            </div>
          ) : null}

          {session.gameId === "tetris" ? (
            <div>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button onClick={() => sendAction({ type: "start" })}>Start</button>
                <button onClick={() => sendAction({ type: "pause" })}>Pause</button>
                <button onClick={() => sendAction({ type: "reset" })}>Reset</button>
                <button onClick={() => sendAction({ type: "left" })}>Left</button>
                <button onClick={() => sendAction({ type: "right" })}>Right</button>
                <button onClick={() => sendAction({ type: "soft" })}>Soft</button>
                <button onClick={() => sendAction({ type: "hard" })}>Hard</button>
                <button onClick={() => sendAction({ type: "rot" })}>Rot</button>
              </div>
              <TetrisWell state={session.state} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
