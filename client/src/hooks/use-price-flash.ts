import { useState, useEffect, useRef, useCallback } from "react";
import { useWebSocketEvent, type WebSocketEvent } from "@/hooks/use-websocket";

interface PriceFlash {
  ticker: string;
  direction: "up" | "down";
  timestamp: number;
}

const FLASH_DURATION = 600;

export function usePriceFlash() {
  const [flashes, setFlashes] = useState<Map<string, PriceFlash>>(new Map());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const handler = useCallback((event: WebSocketEvent) => {
    const ticker = event.data.ticker as string;
    const direction = event.data.direction as "up" | "down";
    if (!ticker || !direction) return;

    setFlashes((prev) => {
      const next = new Map(prev);
      next.set(ticker, { ticker, direction, timestamp: Date.now() });
      return next;
    });

    const existingTimer = timersRef.current.get(ticker);
    if (existingTimer) clearTimeout(existingTimer);

    timersRef.current.set(
      ticker,
      setTimeout(() => {
        setFlashes((prev) => {
          const next = new Map(prev);
          next.delete(ticker);
          return next;
        });
        timersRef.current.delete(ticker);
      }, FLASH_DURATION)
    );
  }, []);

  useWebSocketEvent("price.updated", handler);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
    };
  }, []);

  const getFlashClass = useCallback(
    (ticker: string): string => {
      const flash = flashes.get(ticker);
      if (!flash) return "";
      return flash.direction === "up" ? "price-flash-up" : "price-flash-down";
    },
    [flashes]
  );

  return { getFlashClass, flashes };
}
