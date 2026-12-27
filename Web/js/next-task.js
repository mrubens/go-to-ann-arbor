// Let the browser service input and paint between chunks of city construction.
// A resolved promise alone only runs the microtask queue.
// Safari clamps a chain of nested timers. At one timer per shader
// that alone could add seconds. A posted message also starts a new task.
let channel;
const waiting = [];
export function nextTask() {
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  if (typeof MessageChannel !== 'function' || typeof window === 'undefined') {
    return new Promise(resolve => setTimeout(resolve, 0));
  }
  if (!channel) {
    channel = new MessageChannel();
    channel.port1.onmessage = () => {
      waiting.shift()();
      if (!waiting.length) channel.port1.unref?.();
    };
  }
  return new Promise(resolve => {
    waiting.push(resolve);
    channel.port1.ref?.();
    channel.port2.postMessage(null);
  });
}
