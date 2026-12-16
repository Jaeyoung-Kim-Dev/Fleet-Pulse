import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="topbar-inner">
        <a routerLink="/" class="brand">FleetPulse <span class="brand-tag">EAM</span></a>
        <nav class="nav">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            Fleet Dashboard
          </a>
          <a routerLink="/work-orders" routerLinkActive="active">
            Work Orders
          </a>
        </nav>
      </div>
    </header>

    <main class="container">
      <router-outlet />
    </main>
  `,
})
export class App {
  protected readonly title = signal('frontend');
}
