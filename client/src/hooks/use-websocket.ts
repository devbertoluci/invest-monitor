import { useState, useEffect, useCallback, useRef } from "react";
import { getToken } from "@/lib/auth";

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "reconnecting";

export interface WebSocketEvent {
  eventId: string;
  eventType: string;
  timestamp: string;
  priority: string;
  scope: string;
  userId?: string;
  portfolioId?: string;
  data: Record<string, any>;
  source: string;
}

type EventHandler = (event: WebSocketEvent) => void;

const INITIAL_RECONNECT_DELAY = 1000;
const MAX_RECONNECT_DELAY = 30000;
const PING_INTERVAL = 25000;

let globalWs: WebSocket | null = null;
let globalStatus: ConnectionStatus = "disconnected";
let globalReconnectDelay = INITIAL_RECONNECT_DELAY;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let pingInterval: ReturnType<typeof setInterval> | null = null;
let statusListeners = new Set<(status: ConnectionStatus) => void>();
let eventListeners = new Map<string, Set<EventHandler>>();
let allEventListeners = new Set<EventHandler>();

function setGlobalStatus(status: ConnectionStatus) {
  globalStatus = status;
  for (const listener of statusListeners) {
    listener(status);
  }
}

function emitEvent(event: WebSocketEvent) {
  for (const handler of allEventListeners) {
    try { handler(event); } catch {}
  }

  const typeHandlers = eventListeners.get(event.eventType);
  if (typeHandlers) {
    for (const handler of typeHandlers) {
      try { handler(event); } catch {}
    }
  }
}

function connect() {
  const token = getToken();
  if (!token || globalWs?.readyState === WebSocket.OPEN) return;

  if (globalWs) {
    try { globalWs.close(); } catch {}
    globalWs = null;
  }

  setGlobalStatus("connecting");

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;

  const ws = new WebSocket(url);
  globalWs = ws;

  ws.onopen = () => {
    setGlobalStatus("connected");
    globalReconnectDelay = INITIAL_RECONNECT_DELAY;

    if (pingInterval) clearInterval(pingInterval);
    pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: "ping" }));
      }
    }, PING_INTERVAL);
  };

  ws.onmessage = (evt) => {
    try {
      const message = JSON.parse(evt.data);

      if (message.type === "pong" || message.type === "heartbeat" || message.type === "connected") {
        return;
      }

      if (message.type === "replay" && Array.isArray(message.events)) {
        for (const event of message.events) {
          emitEvent(event);
        }
        return;
      }

      if (message.eventId && message.eventType) {
        emitEvent(message as WebSocketEvent);
      }
    } catch {}
  };

  ws.onclose = (evt) => {
    globalWs = null;
    if (pingInterval) {
      clearInterval(pingInterval);
      pingInterval = null;
    }

    if (evt.code === 4001) {
      setGlobalStatus("disconnected");
      return;
    }

    setGlobalStatus("reconnecting");
    scheduleReconnect();
  };

  ws.onerror = () => {};
}

function scheduleReconnect() {
  if (reconnectTimeout) clearTimeout(reconnectTimeout);
  reconnectTimeout = setTimeout(() => {
    globalReconnectDelay = Math.min(globalReconnectDelay * 2, MAX_RECONNECT_DELAY);
    connect();
  }, globalReconnectDelay);
}

function disconnect() {
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
  if (globalWs) {
    try { globalWs.close(1000); } catch {}
    globalWs = null;
  }
  setGlobalStatus("disconnected");
}

function subscribe(channel: string) {
  if (globalWs?.readyState === WebSocket.OPEN) {
    globalWs.send(JSON.stringify({ action: "subscribe", channel }));
  }
}

export function useWebSocket() {
  const [status, setStatus] = useState<ConnectionStatus>(globalStatus);

  useEffect(() => {
    statusListeners.add(setStatus);
    return () => { statusListeners.delete(setStatus); };
  }, []);

  useEffect(() => {
    const token = getToken();
    if (token && globalStatus === "disconnected") {
      connect();
    }
    return () => {};
  }, []);

  const subscribeToChannel = useCallback((channel: string) => {
    subscribe(channel);
  }, []);

  return {
    status,
    subscribe: subscribeToChannel,
    disconnect,
    reconnect: connect,
  };
}

export function useWebSocketEvent(eventType: string | null, handler: EventHandler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const wrapper: EventHandler = (event) => handlerRef.current(event);

    if (eventType === null) {
      allEventListeners.add(wrapper);
      return () => { allEventListeners.delete(wrapper); };
    } else {
      if (!eventListeners.has(eventType)) {
        eventListeners.set(eventType, new Set());
      }
      eventListeners.get(eventType)!.add(wrapper);
      return () => {
        eventListeners.get(eventType)?.delete(wrapper);
      };
    }
  }, [eventType]);
}
