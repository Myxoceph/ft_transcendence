import { Router } from '../core/Router.js';
import { state, GameSettings } from '../core/StateManager.js';

export class SettingsScreen {
  private router: Router;
  private element: HTMLDivElement;
  private settings: GameSettings;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
    this.settings = { ...state.get('settings') };
  }

  private save(): void {
    state.set('settings', { ...this.settings });
    state.saveSettings();
    this.router.navigate('/menu');
  }
}
