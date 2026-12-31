import {useState} from "react";
import ContentCard from "./content-card";
import {FocusScope} from "./focusable";
import type {Item, Kind} from "../utils/xtream";

export type Entry = {kind: Kind; item: Item};

type Props = {
  title: string;
  entries: Entry[];
  onSelect: (kind: Kind, item: Item, siblings?: Item[]) => void;
};

// A row is mostly off screen: only what shows (and a little more) is built, and it grows as focus moves
// along. That is fewer cards to draw, fewer pictures to fetch, and less for each key press to measure.
const AHEAD = 8;
const BATCH = 6; // added at a time, so most presses rebuild nothing

export default function ContentRow({title, entries, onSelect}: Props) {
  const [reach, setReach] = useState(AHEAD + 1);
  if (entries.length === 0) return null;
  // Live cards play with the row's other channels as the channel-up/down list.
  const channels = entries.filter(e => e.kind === "live").map(e => e.item);

  return (
    <FocusScope focusWhen={false}>
      <div data-row>
        <h2 className="mb-2 pl-28 text-xl font-semibold tracking-tight text-white">
          {title}
        </h2>
        <div className="no-scrollbar flex overflow-x-auto scroll-pl-[7.5rem] scroll-pr-12 pl-[7.5rem] py-5">
          <div
            data-slide="x"
            className="flex w-max flex-none gap-4 pr-12 will-change-transform">
            {entries.slice(0, reach).map(({kind, item}, i) => (
              <div
                key={`${kind}:${item.stream_id ?? item.series_id ?? i}`}
                className={`${kind === "live" ? "w-72" : "w-60"} flex-none`}>
                <ContentCard
                  item={item}
                  kind={kind}
                  onFocusItem={() =>
                    setReach(r => (i + AHEAD > r ? i + AHEAD + BATCH : r))
                  }
                  onSelect={(k, it) =>
                    onSelect(k, it, k === "live" ? channels : undefined)
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </FocusScope>
  );
}
