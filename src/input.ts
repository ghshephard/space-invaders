export interface InputHandlers {
  onPause: () => void;
  onMute: () => void;
  onGesture: () => void;
  onSettings: () => void;
}

export class Input {
  left = false;
  right = false;
  fire = false;
  /** Off while the settings dialog is open, so its sliders get the arrow keys. */
  enabled = true;
  private firePressed = false;

  constructor(private handlers: InputHandlers) {
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
    window.addEventListener('blur', () => this.releaseAll());
  }

  /** True once per fire press; used to start a game. */
  consumeFirePress(): boolean {
    const p = this.firePressed;
    this.firePressed = false;
    return p;
  }

  releaseAll(): void {
    this.left = this.right = this.fire = false;
  }

  private key(e: KeyboardEvent, down: boolean): void {
    if (e.metaKey || e.ctrlKey || e.altKey || !this.enabled) return;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.left = down;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.right = down;
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
      case 'Enter':
        if (down && !this.fire) this.firePressed = true;
        this.fire = down;
        break;
      case 'KeyP':
      case 'Escape':
        if (down && !e.repeat) this.handlers.onPause();
        break;
      case 'KeyM':
        if (down && !e.repeat) this.handlers.onMute();
        break;
      case 'KeyS':
        if (down && !e.repeat) this.handlers.onSettings();
        break;
      default:
        return;
    }
    e.preventDefault();
    if (down) this.handlers.onGesture();
  }

  /** Wires an on-screen button to one of the held controls. */
  bindButton(el: HTMLElement, control: 'left' | 'right' | 'fire'): void {
    const press = (e: PointerEvent) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('down');
      if (control === 'fire' && !this.fire) this.firePressed = true;
      this[control] = true;
      this.handlers.onGesture();
    };
    const release = (e: PointerEvent) => {
      e.preventDefault();
      el.classList.remove('down');
      this[control] = false;
    };
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
