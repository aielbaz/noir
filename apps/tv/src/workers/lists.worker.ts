// Owns the title lists: each section's full one (tens of thousands of entries, ~13 MB of
// JSON) and, until that is saved, single categories asked of the provider (up to a few MB).
// Downloading, parsing, saving and filtering all happen here, off the main thread; the page
// only ever receives the slice it asks for (a category or its first titles, the newest, or
// the matches of a search).
import {getJson, HttpError, RedirectError, TimeoutError} from "../utils/http";
import {sorters, type SortId} from "../utils/sort";
import {pickNewest, slimShow} from "../utils/newest";
import type {Item, Kind} from "../utils/xtream";

const MAX_RESULTS = 1000;
const KEEP_MS = 10 * 60_000; // drop the in-memory copy once idle; the saved one stays

type Entry = {updatedAt: number; items: Item[]; v?: number};

// Saved lists keep only what the app reads from them (see slimShow; the series section is 22 MB
// as sent). Bump when the kept fields change: older saved copies are slimmed on load.
const LIST_VERSION = 2;
const kindOf = (key: string) => key.split("|").pop();

const slim = (key: string, items: Item[]): Item[] =>
  kindOf(key) === "series" ? items.map(slimShow) : items;
type Request = {
  id: number;
  op: "category" | "sync" | "search" | "newest" | "clear";
  key: string; // account + section; empty with "clear": everything
  url?: string;
  categoryId?: string;
  categoryUrls?: string[]; // newest: where to ask for each of categoryIds
  maxAge?: number;
  force?: boolean;
  term?: string;
  sort?: SortId;
  count?: number;
  categoryIds?: string[];
  limit?: number; // category: only the first entries (a Home row shows a handful of a list of thousands)
};

// ---- saved copy (IndexedDB) ----
let dbPromise: Promise<IDBDatabase> | undefined;
const db = () =>
  (dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("streambox-lists", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("lists");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  }));

async function store<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const request = run(d.transaction("lists", mode).objectStore("lists"));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ---- in-memory copy ----
const memory = new Map<string, Entry>();
let dropTimer: ReturnType<typeof setTimeout> | undefined;
const touch = () => {
  clearTimeout(dropTimer);
  dropTimer = setTimeout(() => {
    memory.clear();
    categories.clear();
  }, KEEP_MS);
};

// When a saved list was fetched, kept under its own small key: asking "is it fresh?" must not read the whole
// list (tens of thousands of entries, a good part of the TV's free memory) back out of IndexedDB.
const metaKey = (key: string) => key + "#meta";

async function savedAt(key: string) {
  const loaded = memory.get(key);
  if (loaded) return loaded.updatedAt;
  const meta = await store<{updatedAt: number} | undefined>("readonly", s =>
    s.get(metaKey(key)),
  ).catch(() => undefined);
  if (meta) return meta.updatedAt;
  // Saved before this key existed: read the list once and write it.
  const entry = await have(key);
  if (entry)
    store("readwrite", s =>
      s.put({updatedAt: entry.updatedAt}, metaKey(key)),
    ).catch(() => undefined);
  return entry?.updatedAt;
}

async function have(key: string) {
  let entry = memory.get(key);
  if (!entry) {
    entry =
      (await store<Entry | undefined>("readonly", s => s.get(key)).catch(
        () => undefined,
      )) ?? undefined;
    if (entry && entry.v !== LIST_VERSION) {
      entry = {...entry, items: slim(key, entry.items), v: LIST_VERSION};
      store("readwrite", st => st.put(entry!, key)).catch(() => undefined);
    }
    if (entry) memory.set(key, entry);
  }
  return entry;
}

async function download(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "manual",
    });
    if (response.type === "opaqueredirect") throw new Error("redirect");
    if (!response.ok) throw new Error(`http:${response.status}`);
    const data = await response.json();
    return Array.isArray(data) ? (data as Item[]) : [];
  } catch (error) {
    if (controller.signal.aborted) throw new Error("timeout", {cause: error});
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// Categories asked of the provider because no full list is saved. Kept a while, so a Home row, the banner and
// the grid share one request.
const categories = new Map<string, Promise<Item[]>>();

function fetchCategory(key: string, categoryId: string, url: string) {
  const id = `${key}|${categoryId}`;
  let job = categories.get(id);
  if (!job) {
    // Some panels answer `false`, `null` or an object instead of [] for empty lists.
    job = getJson<unknown>(url).then(data =>
      slim(key, Array.isArray(data) ? (data as Item[]) : []),
    );
    categories.set(id, job);
    job.catch(() => categories.delete(id)); // asked again next time
  }
  return job;
}

const inflight = new Map<string, Promise<Entry>>();
// Background refreshes go one after another: parsing and saving two lists at once (13 MB and 22 MB) takes
// most of the TV's CPU and memory at the same moment, and the page lags for as long as it lasts.
let queue: Promise<unknown> = Promise.resolve();

// Makes sure a copy exists and is newer than maxAge; downloads only when it isn't. A `background` refresh waits
// its turn behind the other refreshes; one a search is waiting for starts at once.
async function sync(
  key: string,
  url: string,
  maxAge: number,
  force: boolean,
  background = false,
) {
  const at = await savedAt(key);
  if (at !== undefined && !force && Date.now() - at < maxAge)
    return {updatedAt: at, refreshed: false};
  let job = inflight.get(key);
  if (!job) {
    const start = background ? queue.then(() => download(url)) : download(url);
    job = start
      .then(async items => {
        const entry: Entry = {
          updatedAt: Date.now(),
          items: slim(key, items),
          v: LIST_VERSION,
        };
        // Only a list somebody is already reading stays in memory; otherwise it waits in IndexedDB until asked for.
        if (memory.has(key)) memory.set(key, entry);
        await store("readwrite", s => s.put(entry, key)).catch(() => undefined);
        await store("readwrite", s =>
          s.put({updatedAt: entry.updatedAt}, metaKey(key)),
        ).catch(() => undefined);
        return entry;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, job);
    if (background) queue = job.catch(() => undefined);
  }
  const entry = await job;
  return {updatedAt: entry.updatedAt, refreshed: true};
}

const reply = (message: unknown) =>
  (self as unknown as Worker).postMessage(message);

// Lists being thrown away: whatever is asked meanwhile waits, so none of them is read on its way out.
let clearing: Promise<unknown> = Promise.resolve();

async function clear(key: string) {
  for (const id of categories.keys())
    if (!key || id.startsWith(`${key}|`)) categories.delete(id);
  if (!key) {
    memory.clear();
    await store("readwrite", s => s.clear());
    return;
  }
  memory.delete(key);
  await store("readwrite", s => s.delete(key));
  await store("readwrite", s => s.delete(metaKey(key)));
}

// How an error crosses to the page (see toError in utils/lists-client).
function messageOf(error: unknown) {
  if (error instanceof RedirectError) return "redirect";
  if (error instanceof TimeoutError) return "timeout";
  if (error instanceof HttpError) return `http:${error.status}`;
  return error instanceof Error ? error.message : "network";
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const {
    id,
    op,
    key,
    url,
    categoryId,
    categoryUrls,
    maxAge,
    force,
    term,
    sort,
    count,
    categoryIds,
    limit,
  } = event.data;
  try {
    touch();
    if (op === "clear") {
      clearing = clearing.then(() => clear(key)).catch(() => undefined);
      await clearing;
      reply({id});
      return;
    }
    await clearing;
    if (op === "sync") {
      reply({id, ...(await sync(key, url!, maxAge ?? 0, !!force, true))});
    } else if (op === "newest") {
      let items = (await have(key))?.items;
      if (!items) {
        items = [];
        // One at a time: this provider allows a single connection.
        for (let i = 0; i < categoryIds!.length; i++)
          items.push(
            ...(await fetchCategory(key, categoryIds![i], categoryUrls![i])),
          );
      }
      reply({
        id,
        items: pickNewest(items, kindOf(key) as Kind, count ?? 8, categoryIds),
      });
    } else if (op === "category") {
      // From the full list if it is saved, without downloading it; otherwise just this category.
      const entry = await have(key);
      let items: Item[] = [];
      if (entry) {
        for (const item of entry.items) {
          if (String(item.category_id) !== categoryId) continue;
          items.push(item);
          if (limit && items.length >= limit) break;
        }
      } else {
        items = await fetchCategory(key, categoryId!, url!);
        if (limit) items = items.slice(0, limit);
      }
      reply({id, items});
    } else {
      await sync(key, url!, Infinity, false);
      const list = (await have(key))?.items ?? [];
      const matches = list.filter(item =>
        item.name?.toLowerCase().includes(term!),
      );
      const compare = sorters[sort!];
      if (compare) matches.sort(compare);
      reply({id, items: matches.slice(0, MAX_RESULTS), total: matches.length});
    }
  } catch (error) {
    reply({id, error: messageOf(error)});
  }
};
