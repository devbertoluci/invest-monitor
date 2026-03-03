import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import type { IncomingMessage } from "http";
import { verifyToken } from "../auth";
import { eventBus } from "./event-bus";
import type { AppEvent } from "./event-types";
import { storage } from "../storage";
import { log } from "../index";

interface Connection {
  id: string;
  ws: WebSocket;
  userId: string;
  rooms: Set<string>;
  connectedAt: string;
  lastEventTimestamp?: string;
  messageCount: number;
  alive: boolean;
}

class ConnectionManager {
  private connections = new Map<string, Connection>();
  private userConnections = new Map<string, Set<string>>();
  private roomMembers = new Map<string, Set<string>>();

  get activeCount(): number {
    return this.connections.size;
  }

  connect(ws: WebSocket, userId: string): Connection {
    const id = `${userId}:${Date.now()}`;
    const conn: Connection = {
      id,
      ws,
      userId,
      rooms: new Set(),
      connectedAt: new Date().toISOString(),
      messageCount: 0,
      alive: true,
    };

    this.connections.set(id, conn);

    if (!this.userConnections.has(userId)) {
      this.userConnections.set(userId, new Set());
    }
    this.userConnections.get(userId)!.add(id);

    this.addToRoom(id, `user:${userId}`);
    conn.rooms.add(`user:${userId}`);

    return conn;
  }

  disconnect(conn: Connection): void {
    for (const room of conn.rooms) {
      const members = this.roomMembers.get(room);
      if (members) {
        members.delete(conn.id);
        if (members.size === 0) this.roomMembers.delete(room);
      }
    }

    const userConns = this.userConnections.get(conn.userId);
    if (userConns) {
      userConns.delete(conn.id);
      if (userConns.size === 0) this.userConnections.delete(conn.userId);
    }

    this.connections.delete(conn.id);
  }

  subscribeToRoom(conn: Connection, room: string): void {
    this.addToRoom(conn.id, room);
    conn.rooms.add(room);
  }

  unsubscribeFromRoom(conn: Connection, room: string): void {
    const members = this.roomMembers.get(room);
    if (members) members.delete(conn.id);
    conn.rooms.delete(room);
  }

  private addToRoom(connId: string, room: string): void {
    if (!this.roomMembers.has(room)) {
      this.roomMembers.set(room, new Set());
    }
    this.roomMembers.get(room)!.add(connId);
  }

  sendToUser(userId: string, data: Record<string, any>): void {
    const connIds = this.userConnections.get(userId);
    if (connIds) this.sendToConnections(connIds, data);
  }

  sendToRoom(room: string, data: Record<string, any>): void {
    const connIds = this.roomMembers.get(room);
    if (connIds) this.sendToConnections(connIds, data);
  }

  broadcast(data: Record<string, any>): void {
    this.sendToConnections(new Set(this.connections.keys()), data);
  }

  private sendToConnections(connIds: Set<string>, data: Record<string, any>): void {
    const payload = JSON.stringify(data);
    const dead: Connection[] = [];

    for (const cid of connIds) {
      const conn = this.connections.get(cid);
      if (!conn) continue;
      if (conn.ws.readyState === WebSocket.OPEN) {
        try {
          conn.ws.send(payload);
          conn.messageCount++;
        } catch {
          dead.push(conn);
        }
      } else {
        dead.push(conn);
      }
    }

    for (const conn of dead) this.disconnect(conn);
  }

  getStats(): Record<string, any> {
    return {
      totalConnections: this.activeCount,
      totalUsers: this.userConnections.size,
      totalRooms: this.roomMembers.size,
      rooms: Object.fromEntries(
        Array.from(this.roomMembers.entries()).map(([r, m]) => [r, m.size])
      ),
    };
  }

  getAllConnections(): Connection[] {
    return Array.from(this.connections.values());
  }
}

const connectionManager = new ConnectionManager();

let wssInstance: WebSocketServer | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

export function stopWebSocket(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (wssInstance) {
    for (const client of wssInstance.clients) {
      client.close(1001, "Server shutting down");
    }
    wssInstance.close();
    wssInstance = null;
  }
}

export function setupWebSocket(httpServer: Server): void {
  const wss = new WebSocketServer({
    server: httpServer,
    path: "/ws",
  });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const token = url.searchParams.get("token");

    if (!token) {
      ws.close(4001, "Token ausente");
      return;
    }

    const payload = verifyToken(token);
    if (!payload) {
      ws.close(4001, "Token invalido");
      return;
    }

    const conn = connectionManager.connect(ws, payload.userId);
    log(`WebSocket conectado: user=${payload.userId} (total: ${connectionManager.activeCount})`, "ws");

    const recentEvents = eventBus.getRecentEvents(`events:user:${payload.userId}`, 10);
    if (recentEvents.length > 0) {
      try {
        ws.send(JSON.stringify({
          type: "replay",
          events: recentEvents,
          count: recentEvents.length,
        }));
      } catch {}
    }

    ws.send(JSON.stringify({ type: "connected", userId: payload.userId }));

    ws.on("message", async (raw: Buffer) => {
      try {
        const message = JSON.parse(raw.toString());
        const action = message.action;

        if (action === "subscribe") {
          const channel = message.channel as string;
          if (channel) {
            if (channel.startsWith("portfolio:")) {
              const portfolioId = channel.replace("portfolio:", "");
              const portfolio = await storage.getPortfolio(portfolioId);
              if (!portfolio || portfolio.userId !== conn.userId) {
                ws.send(JSON.stringify({ type: "error", message: "Acesso negado a esta carteira" }));
                return;
              }
            } else if (channel.startsWith("user:") && channel !== `user:${conn.userId}`) {
              ws.send(JSON.stringify({ type: "error", message: "Acesso negado" }));
              return;
            }
            connectionManager.subscribeToRoom(conn, channel);
            ws.send(JSON.stringify({ type: "subscribed", channel }));
          }
        } else if (action === "unsubscribe") {
          const channel = message.channel;
          if (channel) connectionManager.unsubscribeFromRoom(conn, channel);
        } else if (action === "ping") {
          ws.send(JSON.stringify({ type: "pong", timestamp: new Date().toISOString() }));
        }
      } catch {
        ws.send(JSON.stringify({ type: "error", message: "Mensagem invalida" }));
      }
    });

    ws.on("close", () => {
      connectionManager.disconnect(conn);
      log(`WebSocket desconectado: user=${payload.userId} (total: ${connectionManager.activeCount})`, "ws");
    });

    ws.on("pong", () => {
      conn.alive = true;
    });
  });

  wssInstance = wss;

  heartbeatTimer = setInterval(() => {
    for (const conn of connectionManager.getAllConnections()) {
      if (!conn.alive) {
        conn.ws.terminate();
        connectionManager.disconnect(conn);
        continue;
      }
      conn.alive = false;
      conn.ws.ping();

      if (conn.ws.readyState === WebSocket.OPEN) {
        try {
          conn.ws.send(JSON.stringify({
            type: "heartbeat",
            timestamp: new Date().toISOString(),
            serverTime: new Date().toLocaleTimeString("pt-BR"),
          }));
        } catch {}
      }
    }
  }, 30_000);

  setupEventBridge();

  log("WebSocket gateway inicializado", "ws");
}

function setupEventBridge(): void {
  eventBus.subscribe("*", (event: AppEvent) => {
    if (event.userId) {
      connectionManager.sendToUser(event.userId, event);
    }

    if (event.portfolioId) {
      connectionManager.sendToRoom(`portfolio:${event.portfolioId}`, event);
    }

    if (event.scope === "broadcast") {
      connectionManager.broadcast(event);
    }
  });
}

export function getWsStats(): Record<string, any> {
  return {
    ...connectionManager.getStats(),
    eventBus: eventBus.getStats(),
  };
}
