import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';

type Tab = 'login' | 'register';

export class AuthScreen {
  private router: Router;
  private element: HTMLDivElement;
  private currentTab: Tab = 'login';
  private isLoading = false;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
  }


}