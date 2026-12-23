import { ElementRef, Signal, effect, inject, signal } from '@angular/core';

/**
 * Whether the component is in view, so that a list draws only the rows that can be seen; always true while `watch` is
 * false. Its element needs a size of its own. Call it while a component is created.
 */
export function injectVisible(watch: () => boolean = () => true): Signal<boolean> {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const visible = signal(false);
  effect(onCleanup => {
    if (!watch()) {
      visible.set(true);
      return;
    }
    const observer = new IntersectionObserver(entries => visible.set(entries[entries.length - 1].isIntersecting));
    observer.observe(host.nativeElement);
    onCleanup(() => observer.disconnect());
  });
  return visible.asReadonly();
}
