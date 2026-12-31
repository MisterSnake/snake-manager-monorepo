/**
 * Replaces the IntersectionObserver of jsdom, where nothing is in view: elements are in view when the spec says so.
 * Call it before creating the component, and `restore` at the end.
 */
export function stubVisibility() {
  const original = globalThis.IntersectionObserver;
  const watched = new Map<Element, (visible: boolean) => void>();
  globalThis.IntersectionObserver = class {
    private own: Element[] = [];
    constructor(private callback: IntersectionObserverCallback) { }
    observe(element: Element) {
      this.own.push(element);
      watched.set(element, isIntersecting => this.callback([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
    }
    disconnect() {
      this.own.forEach(element => watched.delete(element));
    }
  } as unknown as typeof IntersectionObserver;
  return {
    show: (element: Element, visible = true) => watched.get(element)?.(visible),
    restore: () => { globalThis.IntersectionObserver = original; }
  };
}
