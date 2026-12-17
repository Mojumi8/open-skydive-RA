import { BrowserWindow } from 'electron';
import type { Frame } from '../../shared/types';
import { publicUrl } from '../core/network';
/** A sandboxed Chromium surface with its own input events; never moves the OS pointer. */
export class ResearchBrowser {
  page?: BrowserWindow;
  cursor = { x: 0, y: 0 };
  async ready() {
    if (this.page && !this.page.isDestroyed()) return this.page;
    const page = new BrowserWindow({
      width: 1280,
      height: 800,
      useContentSize: true,
      show: false,
      frame: false,
      paintWhenInitiallyHidden: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: false,
        partition: 'persist:ra-research-browser',
      },
    });
    this.page = page;
    const contents = page.webContents;
    contents.session.setPermissionRequestHandler((_w, _p, callback) => callback(false));
    contents.session.setPermissionCheckHandler(() => false);
    contents.session.on('will-download', (event) => event.preventDefault());
    const guard = (event: Electron.Event, url: string) => {
      try {
        publicUrl(url);
      } catch {
        event.preventDefault();
      }
    };
    contents.on('will-navigate', guard);
    contents.on('will-redirect', guard);
    contents.setWindowOpenHandler(({ url }) => {
      try {
        publicUrl(url);
        void this.open(url).catch(() => {});
      } catch {}
      return { action: 'deny' };
    });
    await page.loadURL('about:blank');
    return page;
  }
  async open(url: string) {
    const page = await this.ready();
    await page.loadURL(publicUrl(url));
    return this.read();
  }
  async read() {
    const page = await this.ready();
    return page.webContents.executeJavaScript(
      `(()=>({url:location.href,title:document.title,text:(document.body?.innerText||'').slice(0,22000),elements:Array.from(document.querySelectorAll('a,button,input,textarea,select,[role=button]')).slice(0,100).map((e,i)=>{const r=e.getBoundingClientRect();return{index:i,tag:e.tagName,text:(e.textContent||e.getAttribute('aria-label')||e.getAttribute('placeholder')||'').trim().slice(0,120),type:e.getAttribute('type'),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),visible:r.width>0&&r.height>0&&r.y>=0&&r.y<800};}).filter(e=>e.visible),links:Array.from(document.querySelectorAll('a[href]')).slice(0,70).map(a=>({text:a.textContent.trim().slice(0,100),url:a.href}))}))()`,
    );
  }
  async frame(): Promise<Frame> {
    const page = await this.ready();
    const shot = await page.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true });
    const image = shot.resize({ width: 1280, height: 800 });
    return {
      dataUrl: image.toDataURL(),
      width: 1280,
      height: 800,
      source: 'browser',
      capturedAt: Date.now(),
      cursor: this.cursor,
    };
  }
  async click(x: number, y: number) {
    const page = await this.ready();
    this.cursor = { x, y };
    page.webContents.sendInputEvent({ type: 'mouseMove', x, y });
    page.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    page.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 200));
    return this.read();
  }
  async type(text: string) {
    const page = await this.ready();
    await page.webContents.insertText(text);
    return 'Inserted text into the focused independent-browser field.';
  }
  async key(key: string) {
    const page = await this.ready();
    const parts = key.split('+');
    const code = parts.pop() || '';
    const mapping: Record<string, 'control' | 'meta' | 'alt' | 'shift'> = {
      Control: 'control',
      Ctrl: 'control',
      Command: 'meta',
      Meta: 'meta',
      Alt: 'alt',
      Shift: 'shift',
      ControlOrMeta: process.platform === 'darwin' ? 'meta' : 'control',
    };
    const modifiers = parts.map((p) => {
      if (!mapping[p]) throw new Error('Unsupported browser key modifier.');
      return mapping[p];
    });
    if (modifiers.some((m) => ['control', 'meta'].includes(m)) && /^[cvx]$/i.test(code))
      throw new Error(
        'Clipboard shortcuts are disabled in the research browser. Use browser_type for explicit text.',
      );
    page.webContents.sendInputEvent({ type: 'keyDown', keyCode: code, modifiers });
    page.webContents.sendInputEvent({ type: 'keyUp', keyCode: code, modifiers });
    await new Promise((r) => setTimeout(r, 100));
    return this.read();
  }
  async scroll(delta: number) {
    const page = await this.ready();
    page.webContents.sendInputEvent({ type: 'mouseWheel', x: 640, y: 400, deltaY: -delta, deltaX: 0 });
    await new Promise((r) => setTimeout(r, 100));
    return this.read();
  }
  async close() {
    const page = this.page;
    this.page = undefined;
    if (page && !page.isDestroyed()) page.destroy();
  }
}
