
import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';


export class GameScreen {
  private router: Router;
  private element: HTMLDivElement;
  private canvas: HTMLCanvasElement | null = null;
  private scoreboard: Scoreboard | null = null;
}