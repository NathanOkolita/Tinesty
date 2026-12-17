"use client";

import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

export function reconcileTileOrder(order: readonly string[], tileIds: readonly string[]): string[] {
  const available = new Set(tileIds);
  const retained = order.filter((id) => available.has(id));
  const retainedIds = new Set(retained);
  return [...retained, ...tileIds.filter((id) => !retainedIds.has(id))];
}

export function moveTileInOrder(order: readonly string[], tileId: string, direction: -1 | 1): string[] {
  const index = order.indexOf(tileId);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= order.length) return [...order];
  const next = [...order];
  [next[index], next[destination]] = [next[destination]!, next[index]!];
  return next;
}

export function moveTileToIndex(order: readonly string[], tileId: string, destinationIndex: number): string[] {
  const sourceIndex = order.indexOf(tileId);
  if (sourceIndex < 0 || destinationIndex < 0 || destinationIndex >= order.length || sourceIndex === destinationIndex) {
    return [...order];
  }
  const next = [...order];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(destinationIndex, 0, moved!);
  return next;
}

type ActiveTileDrag = {
  pointerId: number;
  tileId: string;
  sourceIndex: number;
  destinationIndex: number;
  startX: number;
  startY: number;
  moved: boolean;
};

const DRAG_START_DISTANCE = 7;

/**
 * Keeps presentation-only tile order for every private hand that appears in a
 * pass-around game. Tile identity and authoritative game state are untouched.
 */
export function useReorderableTiles<T extends { id: string }>(scopeKey: string, tiles: readonly T[]) {
  const [orders, setOrders] = useState<Record<string, string[]>>({});
  const [dragPreview, setDragPreview] = useState<{ tileId: string; destinationIndex: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeDragRef = useRef<ActiveTileDrag | null>(null);
  const suppressedClickRef = useRef<{ tileId: string; until: number } | null>(null);
  const tileIds = useMemo(() => tiles.map(({ id }) => id), [tiles]);
  const order = useMemo(
    () => reconcileTileOrder(orders[scopeKey] ?? [], tileIds),
    [orders, scopeKey, tileIds],
  );
  const byId = useMemo(() => new Map(tiles.map((tile) => [tile.id, tile])), [tiles]);
  const orderedTiles = useMemo(
    () => order.map((id) => byId.get(id)).filter((tile): tile is T => tile !== undefined),
    [byId, order],
  );

  const moveTile = (tileId: string, direction: -1 | 1) => {
    setOrders((current) => {
      const currentOrder = reconcileTileOrder(current[scopeKey] ?? [], tileIds);
      return { ...current, [scopeKey]: moveTileInOrder(currentOrder, tileId, direction) };
    });
  };

  const moveTileTo = (tileId: string, destinationIndex: number) => {
    setOrders((current) => {
      const currentOrder = reconcileTileOrder(current[scopeKey] ?? [], tileIds);
      return { ...current, [scopeKey]: moveTileToIndex(currentOrder, tileId, destinationIndex) };
    });
  };

  const nearestTileIndex = (clientX: number, clientY: number): number | null => {
    const elements = containerRef.current?.querySelectorAll<HTMLElement>("[data-tinesty-reorder-index]");
    if (!elements?.length) return null;
    let nearestIndex: number | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    elements.forEach((element) => {
      const index = Number(element.dataset.tinestyReorderIndex);
      if (!Number.isInteger(index)) return;
      const rect = element.getBoundingClientRect();
      const distance = (clientX - (rect.left + rect.width / 2)) ** 2 + (clientY - (rect.top + rect.height / 2)) ** 2;
      if (distance < nearestDistance) {
        nearestIndex = index;
        nearestDistance = distance;
      }
    });
    return nearestIndex;
  };

  const dragPropsFor = (tileId: string, index: number) => ({
    "data-tinesty-reorder-index": index,
    "data-dragging": dragPreview?.tileId === tileId,
    "data-drop-target": dragPreview !== null && dragPreview.destinationIndex === index,
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
      activeDragRef.current = {
        pointerId: event.pointerId,
        tileId,
        sourceIndex: index,
        destinationIndex: index,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const active = activeDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      if (!active.moved && Math.hypot(event.clientX - active.startX, event.clientY - active.startY) < DRAG_START_DISTANCE) return;
      active.moved = true;
      event.preventDefault();
      const destinationIndex = nearestTileIndex(event.clientX, event.clientY);
      if (destinationIndex !== null) active.destinationIndex = destinationIndex;
      setDragPreview({ tileId: active.tileId, destinationIndex: active.destinationIndex });
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      const active = activeDragRef.current;
      if (!active || active.pointerId !== event.pointerId) return;
      if (active.moved) {
        moveTileTo(active.tileId, active.destinationIndex);
        suppressedClickRef.current = { tileId: active.tileId, until: performance.now() + 500 };
        event.preventDefault();
      }
      activeDragRef.current = null;
      setDragPreview(null);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => {
      if (activeDragRef.current?.pointerId !== event.pointerId) return;
      activeDragRef.current = null;
      setDragPreview(null);
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      moveTile(tileId, event.key === "ArrowLeft" ? -1 : 1);
    },
  });

  const consumeReorderClick = (tileId: string): boolean => {
    const suppressed = suppressedClickRef.current;
    if (!suppressed || suppressed.tileId !== tileId || performance.now() > suppressed.until) return false;
    suppressedClickRef.current = null;
    return true;
  };

  return { orderedTiles, containerRef, dragPropsFor, consumeReorderClick };
}
