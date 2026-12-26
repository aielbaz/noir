import {useCallback, useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {getCategories, type Kind} from "../utils/xtream";
import {categoryItems} from "../utils/lists-client";
import {useApp} from "../context/app-provider";

// Category lists are small and cheap to persist. Item lists can be tens of
// thousands of entries, so they stay in memory only (`meta.persist` unset) and
// are dropped quickly once unused.
export function useCategories(kind: Kind) {
  const {creds} = useApp();
  return useQuery({
    queryKey: ["categories", kind],
    queryFn: ({signal}) => getCategories(creds!, kind, {signal}),
    enabled: !!creds,
    meta: {persist: true},
  });
}

export function useCategoryItems(
  kind: Kind,
  categoryId: string | null | undefined,
) {
  const {creds} = useApp();
  return useQuery({
    queryKey: ["items", kind, categoryId],
    queryFn: () => categoryItems(creds!, kind, categoryId!),
    enabled: !!creds && categoryId != null,
    // Skip the deep comparison of thousands of entries on every refetch; it costs more than it saves on a TV.
    structuralSharing: false,
    // Long enough to watch a film and come back to the same list without a reload.
    gcTime: 1000 * 60 * 45,
  });
}

// Grows the rendered slice of an already-loaded list page by page.
export function usePaged<T>(
  items: T[],
  resetKey: string,
  pageSize = 60,
  initialCount = pageSize,
) {
  const [state, setState] = useState({
    key: resetKey,
    count: Math.max(pageSize, initialCount),
  });
  const count = state.key === resetKey ? state.count : pageSize;

  const loadMore = useCallback(() => {
    setState(s => ({
      key: resetKey,
      count: (s.key === resetKey ? s.count : pageSize) + pageSize,
    }));
  }, [resetKey, pageSize]);

  return {
    visible: items.length > count ? items.slice(0, count) : items,
    count,
    hasMore: count < items.length,
    loadMore,
  };
}

// The first few titles of a category, for a Home row: small enough to be saved with the query cache, so a
// row is on screen at once on the next launch.
export function useCategoryHead(
  kind: Kind,
  categoryId: string,
  limit: number,
  enabled: boolean,
) {
  const {creds} = useApp();
  return useQuery({
    queryKey: [
      "items",
      kind,
      categoryId,
      "head",
      limit,
      creds?.base,
      creds?.username,
    ],
    queryFn: () => categoryItems(creds!, kind, categoryId, limit),
    enabled: !!creds && enabled,
    meta: {persist: true},
  });
}
