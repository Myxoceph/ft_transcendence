import { Router } from '../core/Router.js';


const MENU_ROUTES = ['/game', '/tournament', '/settings', '/game/online', '/chat'] as const;
type MenuRoute = typeof MENU_ROUTES[number];

export class MenuScreen {
  private router: Router;
  private element: HTMLDivElement;
  private cancelAnim: (() => void) | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  _unsubUnread: (() => void) | null = null;
  private _unsubI18n: (() => void) | null = null;
  private _container: HTMLElement | null = null;
  private stars: Star[] = [];
  private canvas: HTMLCanvasElement | null = null;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
  }

}

class Star {
  constructor(
    public x: number,
    public y: number,
    private speed: number,
    private opacity: number,
  ) {}

  update(dt: number, w: number, h: number): void {
    this.y += this.speed * (dt / 16);
    if (this.y > h) {
      this.y = 0;
      this.x = Math.random() * w;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(Math.round(this.x), Math.round(this.y), 2, 2);
    ctx.restore();
  }
}
