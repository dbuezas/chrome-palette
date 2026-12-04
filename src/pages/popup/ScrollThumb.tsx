// A scrollbar thumb drawn over the list, so the rows (and the selected
// row's background) use the full width: a native scrollbar keeps its own
// strip, which rows can't paint under. Follows the list's scrolling and
// size; dragging it scrolls the list.
import { createSignal, onCleanup, onMount } from "solid-js";

export default function ScrollThumb(props: { list: () => HTMLElement }) {
  const [box, setBox] = createSignal({ top: 0, height: 0 });
  let frame = 0;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const { scrollTop, scrollHeight, clientHeight } = props.list();
      // no thumb when everything fits
      if (scrollHeight <= clientHeight) return setBox({ top: 0, height: 0 });
      const height = Math.max(20, (clientHeight * clientHeight) / scrollHeight);
      const top =
        (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - height);
      setBox({ top, height });
    });
  };
  onMount(() => {
    const list = props.list();
    list.addEventListener("scroll", update, { passive: true });
    // rows come and go (typing, "show more"): the content height changes
    const rows = new MutationObserver(update);
    rows.observe(list, { childList: true, subtree: true });
    update();
    onCleanup(() => {
      list.removeEventListener("scroll", update);
      rows.disconnect();
      cancelAnimationFrame(frame);
    });
  });
  const drag = (e: PointerEvent) => {
    e.preventDefault(); // keeps the focus (and the popup) where it is
    const thumb = e.currentTarget as HTMLElement;
    const list = props.list();
    const startY = e.clientY;
    const startTop = list.scrollTop;
    // thumb pixels -> list pixels
    const ratio =
      (list.scrollHeight - list.clientHeight) /
      (list.clientHeight - box().height);
    const move = (m: PointerEvent) =>
      (list.scrollTop = startTop + (m.clientY - startY) * ratio);
    thumb.setPointerCapture(e.pointerId);
    thumb.addEventListener("pointermove", move);
    thumb.addEventListener(
      "pointerup",
      () => thumb.removeEventListener("pointermove", move),
      { once: true }
    );
  };
  return (
    <div
      class="scroll_thumb"
      style={{
        transform: `translateY(${box().top}px)`,
        height: `${box().height}px`,
      }}
      onPointerDown={drag}
    />
  );
}
