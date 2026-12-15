import ReactDOM from 'react-dom/client';
import { resolveSiteAdapter } from '../../adapters';
import { App } from '../../components/App';
import './style.css';

export default defineContentScript({
  matches: [
    'https://chatgpt.com/*',
    'https://chat.openai.com/*',
    'https://gemini.google.com/*',
    'https://chat.deepseek.com/*'
  ],
  cssInjectionMode: 'ui',
  runAt: 'document_idle',

  async main(ctx) {
    const adapter = resolveSiteAdapter();
    if (!adapter) return;

    const ui = await createShadowRootUi(ctx, {
      name: 'aifork-shadow-ui',
      position: 'overlay',
      zIndex: 2147483646,
      anchor: 'body',
      isolateEvents: [
        'keydown',
        'keyup',
        'keypress',
        'paste',
        'copy',
        'cut'
      ],
      onMount(container) {
        const mountEl = document.createElement('div');
        container.appendChild(mountEl);
        const root = ReactDOM.createRoot(mountEl);
        root.render(<App adapter={adapter} />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      }
    });

    ui.autoMount();
  }
});
