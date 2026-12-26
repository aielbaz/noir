import ListsWorker from "../workers/lists.worker?worker&inline";
import {HttpError, RedirectError, TimeoutError} from "./http";
import {itemsUrl, type Creds, type Item, type Kind} from "./xtream";
import type {SortId} from "./sort";

// Page-side handle to the lists worker (see workers/lists.worker.ts).
let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<
  number,
  {resolve: (value: never) => void; reject: (error: Error) => void}
>();

function toError(message: string): Error {
  if (message === "redirect") return new RedirectError();
  if (message === "timeout") return new TimeoutError();
  if (message.startsWith("http:"))
    return new HttpError(Number(message.slice(5)));
  return new Error(message);
}

function call<T>(message: Record<string, unknown>): Promise<T> {
  if (!worker) {
    worker = new ListsWorker();
    worker.onmessage = (e: MessageEvent<{id: number; error?: string}>) => {
      const job = pending.get(e.data.id);
      if (!job) return;
      pending.delete(e.data.id);
      if (e.data.error) job.reject(toError(e.data.error));
      else job.resolve(e.data as never);
    };
  }
  const id = ++nextId;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {resolve: resolve as (v: never) => void, reject});
    worker!.postMessage({id, ...message});
  });
}

const keyOf = (creds: Creds, kind: Kind) =>
  `${creds.base}|${creds.username}|${kind}`;

// A category's titles (or the first `limit` of them): from the saved full list, or without one from the
// provider. Either way the work is the worker's.
export async function categoryItems(
  creds: Creds,
  kind: Kind,
  categoryId: string,
  limit?: number,
) {
  const r = await call<{items: Item[]}>({
    op: "category",
    key: keyOf(creds, kind),
    url: itemsUrl(creds, kind, categoryId),
    categoryId,
    limit,
  });
  return r.items;
}

// The newest titles of the given categories, from the same places.
export async function newestItems(
  creds: Creds,
  kind: Kind,
  count: number,
  categoryIds: string[],
) {
  const r = await call<{items: Item[]}>({
    op: "newest",
    key: keyOf(creds, kind),
    count,
    categoryIds,
    categoryUrls: categoryIds.map(id => itemsUrl(creds, kind, id)),
  });
  return r.items;
}

export async function searchSaved(
  creds: Creds,
  kind: Kind,
  term: string,
  sort: SortId,
) {
  return call<{items: Item[]; total: number}>({
    op: "search",
    key: keyOf(creds, kind),
    url: itemsUrl(creds, kind, null),
    term,
    sort,
  });
}

// Downloads a section's full list if none is saved (saved ones are thrown away once out of date). Done when
// the section is entered, since Home doesn't need it, so that searching there doesn't have to wait.
export async function syncList(creds: Creds, kind: Kind) {
  await call({
    op: "sync",
    key: keyOf(creds, kind),
    url: itemsUrl(creds, kind, null),
    maxAge: Infinity,
  });
}

// Throws saved lists away: one section's, or all of them.
export async function clearLists(creds?: Creds, kind?: Kind) {
  const key = creds && kind ? keyOf(creds, kind) : "";
  await call({op: "clear", key}).catch(() => undefined);
}
