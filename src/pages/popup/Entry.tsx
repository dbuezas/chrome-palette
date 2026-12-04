// render inside top level Solid component
import "./Entry.css";

import { Show, createEffect, createMemo } from "solid-js";

import { runCommand } from "./App";
import Keyword from "./Keyword";
import Shortcut from "./Shortcut";
import { Command } from "./commands/general";
import { highlight } from "./search/highlight";
import type { Match } from "./search/search";
import { parsedInput } from "./util/signals";
import timeAgo from "./util/time-ago";

let faviconBase: string | undefined;
export function faviconURL(u?: string) {
  if (!u) return u;
  faviconBase ??= chrome.runtime.getURL("/_favicon/?size=32&pageUrl=");
  return faviconBase + encodeURIComponent(u);
}

export default function Entry(props: {
  isSelected: boolean;
  command: Command;
  highlights: Match["highlights"];
}) {
  const title = createMemo(() => {
    const txt = props.command.title || "";
    if (!parsedInput().query) return txt;
    return highlight(txt, props.highlights[0]);
  });
  const subtitle = createMemo(() => {
    const txt = props.command.subtitle || "";
    if (!parsedInput().query) return txt;
    return highlight(txt, props.highlights[1]);
  });
  const url = createMemo(() => {
    if (!("url" in props.command)) return "";
    const txt = props.command.url || "";
    if (!parsedInput().query) return txt;
    return highlight(txt, props.highlights[2]);
  });
  return (
    <li
      class="Entry"
      classList={{
        selected: props.isSelected,
      }}
      onClick={(e) => {
        runCommand(props.command, e.metaKey || e.ctrlKey);
      }}
      ref={(el) => {
        createEffect(() => {
          if (props.isSelected) {
            el.scrollIntoView({ behavior: "auto", block: "nearest" });
          }
        });
      }}
    >
      <Show when={props.command.icon || faviconURL(props.command.url)}>
        {(icon) => (
          <img
            classList={{
              img: true,
              img_big: !!(subtitle() || url()),
            }}
            src={icon()}
            alt=""
            loading="lazy"
          />
        )}
      </Show>

      <div class="text">
        <div class="title">
          <Show when={parsedInput().query} fallback={props.command.title}>
            {title()}
          </Show>
        </div>
        <div class="subtitle">
          <Show when={parsedInput().query} fallback={props.command.subtitle}>
            {subtitle()}
          </Show>
        </div>
        <div class="subtitle">
          <Show when={parsedInput().query} fallback={props.command.url}>
            {url()}
          </Show>
          <Show when={props.command.lastVisitTime}>
            {(time) => <span class="time_ago">{timeAgo(time())}</span>}
          </Show>
        </div>
      </div>
      <Show when={props.command.remove}>
        {(remove) => (
          // the selected row says what Shift+Backspace does; a click does it
          // too. Every removable row keeps its room (hidden), so selecting
          // one doesn't reflow its text.
          <span
            class="Shortcut remove"
            classList={{ shown: props.isSelected }}
            onClick={(e) => {
              e.stopPropagation();
              remove()(props.command);
            }}
          >
            <span class="label">{props.command.removeLabel ?? "Remove"}</span>
            <span class="Shortcut">
              <kbd>⇧</kbd>
              <kbd>⌫</kbd>
            </span>
          </span>
        )}
      </Show>
      <Shortcut keys={props.command.shortcut} />
      <Keyword keyword={props.command.keyword} />
    </li>
  );
}
