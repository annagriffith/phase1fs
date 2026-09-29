import { CommonModule } from '@angular/common';
import { Component, ViewEncapsulation, OnInit, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { User } from './models/user';
import { ApiService } from './services/api.service';
import { SessionService } from './services/session.service';
import { SocketService } from './services/socket.service';

@Component({
  selector: 'app-authenticated-shell',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  encapsulation: ViewEncapsulation.None,
  template: `
    <main class="app-shell">
      <header class="topbar">
        <a class="topbar-brand" routerLink="/dashboard">
          <span class="topbar-brand-icon">B</span>
          <span>Better Chat</span>
        </a>
        <div class="topbar-tools">
          <span class="user-avatar" aria-hidden="true">{{ user?.firstName?.charAt(0) || 'U' }}</span>
          <span class="user-info"><strong>{{ user?.firstName || 'User' }}</strong><span class="role-badge">{{ roleLabel }}</span></span>
        </div>
      </header>
      <div class="workspace">
        <nav class="sidebar" aria-label="Main navigation">
          <a class="sidebar-brand" routerLink="/dashboard"><span class="sidebar-brand-icon">B</span><span class="sidebar-brand-text">Better Chat</span></a>
          <div class="nav-list">
            <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link"><span class="nav-icon" aria-hidden="true">D</span><span>Dashboard</span></a>
            <a routerLink="/groups" routerLinkActive="active" class="nav-link"><span class="nav-icon" aria-hidden="true">G</span><span>Groups</span></a>
            <a routerLink="/requests" routerLinkActive="active" class="nav-link"><span class="nav-icon" aria-hidden="true">R</span><span>Requests</span></a>
            <a routerLink="/profile" routerLinkActive="active" class="nav-link"><span class="nav-icon" aria-hidden="true">S</span><span>Profile</span></a>
            <a *ngIf="user?.role === 'superAdmin'" routerLink="/super-admin" routerLinkActive="active" class="nav-link"><span class="nav-icon" aria-hidden="true">A</span><span>Super Admin</span><span *ngIf="pendingCount() > 0" class="pending-badge">{{ pendingCount() }}</span></a>
            <button type="button" class="nav-link nav-link-logout" (click)="logout()"><span class="nav-icon" aria-hidden="true">L</span><span>Logout</span></button>
          </div>
        </nav>
        <section class="content"><div class="main-content"><ng-content /></div></section>
      </div>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; }
    .app-shell { display: flex; flex-direction: column; min-height: 100vh; background: var(--bg-light); color: var(--dark); }
    .app-shell .topbar { height: var(--header-height); display: flex; align-items: center; justify-content: space-between; padding: 0 var(--content-padding); background: var(--bg-white); border-bottom: 1px solid var(--grey-lighter); }
    .topbar-brand { display: inline-flex; align-items: center; gap: 10px; color: var(--dark); text-decoration: none; font-size: 17px; font-weight: 700; }
    .topbar-brand-icon, .sidebar-brand-icon { display: inline-flex; align-items: center; justify-content: center; color: #fff; background: var(--primary-orange); font-weight: 700; }
    .topbar-brand-icon { width: 30px; height: 30px; border-radius: var(--radius-md); }
    .topbar-tools { display: flex; align-items: center; gap: 10px; }
    .user-avatar { width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--primary-orange); color: #fff; font-weight: 700; }
    .user-info { display: flex; align-items: center; gap: 8px; font-size: 13px; }
    .role-badge { padding: 3px 7px; border-radius: var(--radius-sm); background: var(--bg-light); color: var(--grey); font-size: 11px; }
    .workspace { display: flex; flex: 1; min-height: 0; }
    .app-shell .sidebar { width: var(--sidebar-width); flex: 0 0 var(--sidebar-width); padding: 16px 12px; display: flex; flex-direction: column; background: var(--bg-white); border-right: 1px solid var(--grey-lighter); }
    .sidebar-brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 16px; margin-bottom: 16px; color: var(--dark); text-decoration: none; border-bottom: 1px solid var(--grey-lighter); }
    .sidebar-brand-icon { width: 30px; height: 30px; border-radius: var(--radius-md); font-size: 14px; }
    .sidebar-brand-text { font-size: 14px; font-weight: 700; }
    .nav-list { display: flex; flex-direction: column; gap: 4px; flex: 1; }
    .nav-link { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-left: 3px solid transparent; border-radius: var(--radius-md); color: var(--charcoal); text-decoration: none; font-size: 13px; }
    .nav-link:hover { background: var(--bg-light); color: var(--primary-orange); }
    .nav-link.active { border-left-color: var(--primary-orange); background: var(--orange-soft); color: var(--primary-orange); font-weight: 700; }
    .nav-icon { width: 18px; text-align: center; }
    .pending-badge { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--primary-orange); color: #fff; font-size: 11px; font-weight: 700; }
    .nav-link-logout { width: 100%; margin-top: auto; border-top: 1px solid var(--grey-lighter); border-left: 0; border-radius: 0; padding-top: 16px; background: transparent; text-align: left; }
    .app-shell .content { flex: 1; min-width: 0; padding: 28px var(--content-padding); background: var(--bg-light); }
    .main-content { width: min(100%, var(--max-content-width)); margin: 0 auto; }
    @media (max-width: 768px) {
      .app-shell .sidebar { width: 100%; flex-basis: auto; flex-direction: row; overflow-x: auto; padding: 8px; border-right: 0; border-bottom: 1px solid var(--grey-lighter); }
      .sidebar-brand { display: none; }
      .nav-list { flex-direction: row; gap: 2px; min-width: max-content; }
      .nav-link { border-left: 0; border-bottom: 3px solid transparent; white-space: nowrap; padding: 9px 12px; }
      .nav-link.active { border-bottom-color: var(--primary-orange); }
      .nav-link-logout { width: auto; margin-top: 0; border-top: 0; }
      .workspace { flex-direction: column; }
      .app-shell .content { padding: 20px 14px; }
      .user-info { display: none; }
    }
  `],
})
export class AuthenticatedShellComponent implements OnInit {
  user: Omit<User, 'password'> | null = null;
  pendingCount = signal(0);

  constructor(
    private readonly router: Router,
    private readonly api: ApiService,
    private readonly session: SessionService,
    private readonly socket: SocketService
  ) {
    this.user = this.session.getCurrentUser();
  }

  ngOnInit(): void {
    if (this.user?.role !== 'superAdmin') return;
    const requesterId = this.user.id;
    forkJoin({
      groupRequests: this.api.getAdminGroupRequests(requesterId).pipe(catchError(() => of([]))),
      userReports: this.api.getUserReports(requesterId).pipe(catchError(() => of([]))),
      deletionRequests: this.api.getGroupDeletionRequests(requesterId).pipe(catchError(() => of([]))),
    }).subscribe(({ groupRequests, userReports, deletionRequests }) => {
      this.pendingCount.set(groupRequests.length + userReports.length + deletionRequests.length);
    });
  }

  get roleLabel(): string {
    if (this.user?.role === 'superAdmin') return 'Super Admin';
    return 'Member';
  }

  logout(): void {
    this.session.clear();
    this.socket.disconnect();
    void this.router.navigate(['/login']);
  }
}
