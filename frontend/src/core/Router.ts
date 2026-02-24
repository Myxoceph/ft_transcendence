
export type RouteHandler = () => void;

export interface RouteGuard {
  path: string;
  guard: () => boolean;
  redirect: string;
}

export class Router {
  private routes: Map<string, RouteHandler> = new Map();
  private guards: RouteGuard[] = [];
  private currentPath: string = '';
  private notFoundHandler: RouteHandler | null = null;

  constructor() {
    window.addEventListener('hashchange', () => this.handleRoute());
    window.addEventListener('load', () => this.handleRoute());
  }

  register(path: string, handler: RouteHandler): this {
    this.routes.set(path, handler);
    return this;
  }

  addGuard(guard: RouteGuard): this {
    this.guards.push(guard);
    return this;
  }

  onNotFound(handler: RouteHandler): this {
    this.notFoundHandler = handler;
    return this;
  }

  navigate(path: string): void {
    window.location.hash = path;
  }

  getCurrentPath(): string {
    return this.currentPath;
  }

  replace(path: string): void {
    const base = window.location.href.split('#')[0];
    window.location.replace(`${base}#${path}`);
  }

  private handleRoute(): void {
    const raw = window.location.hash.slice(1);
    const path = raw || '/menu';

    for (const g of this.guards) {
      if (g.path === path && !g.guard()) {
        this.navigate(g.redirect);
        return;
      }
    }

    this.currentPath = path;

    const handler = this.routes.get(path);
    if (handler) {
      handler();
    } else if (this.notFoundHandler) {
      this.notFoundHandler();
    } else {
      this.navigate('/menu');
    }
  }
}
