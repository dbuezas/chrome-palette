import { onCleanup } from "solid-js";

// Calls `callback` each time `el` scrolls into view. Use it in a ref callback.
export function onVisible(el: Element, callback: () => void) {
  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) callback();
  });
  observer.observe(el);
  onCleanup(() => observer.disconnect());
}
