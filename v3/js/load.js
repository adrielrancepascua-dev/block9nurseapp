// The content files in /assets are classic scripts that set window globals.
// v3 loads them only when a screen needs them, so the first open stays light.
const pending = new Map();

export function loadScript(src) {
  if (!pending.has(src)) {
    pending.set(src, new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => { pending.delete(src); reject(new Error('Could not load ' + src)); };
      document.head.appendChild(el);
    }));
  }
  return pending.get(src);
}

export const esc = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
