// Route-local resources. Each renderer can sleep independently and redraw once on invalidation.
export function createScene(root, paused) {
  const controller = new AbortController(),
    cleanups = [];
  const cleanup = (fn) => cleanups.push(fn);
  function listen(target, event, fn, options) {
    target.addEventListener(event, fn, {
      ...options,
      signal: controller.signal,
    });
  }
  function observe(Observer, target, fn) {
    const observer = new Observer(fn);
    observer.observe(target);
    cleanup(() => observer.disconnect());
  }
  function loop(draw, enabled = () => true) {
    let id = 0;
    function wake() {
      if (!id && !document.hidden && enabled() && !controller.signal.aborted)
        id = requestAnimationFrame(tick);
    }
    function tick(time) {
      id = 0;
      if (!enabled() || document.hidden) return;
      draw(time);
      if (!scope.paused) wake();
    }
    listen(document, "visibilitychange", wake);
    listen(root, "gym:motion", wake);
    listen(root, "gym:terrain", wake);
    listen(window, "resize", wake);
    cleanup(() => cancelAnimationFrame(id));
    wake();
    return wake;
  }
  const scope = {
    root,
    paused,
    listen,
    observe,
    loop,
    cleanup,
    dispose() {
      controller.abort();
      for (const fn of cleanups.reverse()) fn();
    },
  };
  return scope;
}
