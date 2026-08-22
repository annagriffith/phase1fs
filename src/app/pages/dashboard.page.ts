import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';
import { SessionService } from '../services/session.service';
import { Group } from '../models/group';
import { AppRequest } from '../models/request';
import { User } from '../models/user';

type DashboardView = 'discover' | 'myGroups' | 'myRequests';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="dashboard-shell">
      <header class="topbar">
        <a class="wordmark" routerLink="/dashboard">BetterCampus</a>
        <div class="account-tools">
          <button class="icon-button" type="button" aria-label="Notifications">&#x25CB;</button>
          <span class="avatar" aria-hidden="true">{{ loggedInUser?.firstName?.charAt(0) || 'U' }}</span>
          <span>{{ loggedInUser?.firstName || 'User' }}</span>
        </div>
      </header>

      <div class="workspace">
        <nav class="sidebar" aria-label="Main navigation">
          <a class="active" routerLink="/dashboard">Dashboard</a>
          <a routerLink="/groups">Groups</a>
          <a routerLink="/dashboard" (click)="activeView = 'myRequests'; loadMyRequests()">Requests</a>
          <a routerLink="/profile">Profile</a>
          <a href="#" (click)="$event.preventDefault(); logout()">Logout</a>
        </nav>

        <section class="dashboard-content">
          <div class="content-heading">
            <h1>Welcome, {{ loggedInUser?.firstName || 'User' }}!</h1>
            <p>Role: {{ loggedInUser?.role || 'User' }}</p>
          </div>

          <p *ngIf="message" class="message">{{ message }}</p>

          <div class="content-grid">
            <div class="group-content">
              <section class="group-section">
                <div class="section-heading"><h2>My Groups</h2><a routerLink="/groups">View all</a></div>
                <div class="group-grid">
                  <article *ngFor="let group of myGroups.slice(0, 2)" class="group-card">
                    <div class="group-image" aria-hidden="true"></div>
                    <div><h3>{{ group.name }}</h3><p>{{ group.description }}</p><small>Members: {{ group.memberIds.length }}</small></div>
                  </article>
                  <p *ngIf="myGroups.length === 0" class="empty-state">You are not a member of any groups yet.</p>
                </div>
              </section>

              <section class="group-section">
                <div class="section-heading"><h2>Available Groups</h2><a routerLink="/groups">Browse all</a></div>
                <div class="group-grid">
                  <article *ngFor="let group of groups.slice(0, 2)" class="group-card">
                    <div class="group-image" aria-hidden="true"></div>
                    <div><h3>{{ group.name }}</h3><p>{{ group.description }}</p><small>Members: {{ group.memberIds.length }}</small></div>
                  </article>
                </div>
              </section>
            </div>

            <aside class="quick-actions">
              <h2>Quick Actions</h2>
              <a routerLink="/groups">View My Groups</a>
              <a routerLink="/groups">Browse Groups</a>
              <a routerLink="/dashboard" (click)="activeView = 'myRequests'; loadMyRequests()">Pending Requests</a>
            </aside>
          </div>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .dashboard-shell {
        min-height: 100vh;
        color: #111;
        background: #fff;
      }
      .topbar {
        height: 60px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 3.2%;
        border: 1px solid #222;
        box-sizing: border-box;
      }
      .wordmark {
        color: inherit;
        text-decoration: none;
        font-size: 1.25rem;
        font-weight: 600;
      }
      .account-tools {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .icon-button {
        border: 0;
        background: transparent;
        font-size: 1.8rem;
        cursor: pointer;
      }
      .avatar {
        width: 34px;
        height: 34px;
        display: grid;
        place-items: center;
        border: 1px solid #222;
        border-radius: 50%;
        font-size: 0.85rem;
      }
      .workspace {
        display: grid;
        grid-template-columns: 185px 1fr;
        min-height: calc(100vh - 60px);
      }
      .sidebar {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 1rem 0.5rem;
        border-left: 1px solid #222;
        border-right: 1px solid #222;
      }
      .sidebar a {
        padding: 0.8rem 1rem;
        color: inherit;
        text-decoration: none;
      }
      .sidebar a.active,
      .sidebar a:hover {
        background: #e8e8e8;
      }
      .dashboard-content {
        padding: 1.8rem 2.5%;
      }
      .content-heading h1 {
        margin: 0;
        font-size: 2rem;
      }
      .content-heading p {
        margin: 0.45rem 0 2rem;
      }
      .content-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 195px;
        gap: 2rem;
      }
      .section-heading {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
      }
      h2 {
        margin: 0 0 0.8rem;
        font-size: 1.1rem;
      }
      .section-heading a {
        color: #111;
        font-size: 0.8rem;
      }
      .group-section + .group-section {
        margin-top: 2rem;
      }
      .group-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.85rem;
      }
      .group-card {
        display: grid;
        grid-template-columns: 68px 1fr;
        gap: 0.85rem;
        min-height: 124px;
        padding: 0.8rem;
        border: 1px solid #777;
        box-sizing: border-box;
      }
      .group-image {
        width: 56px;
        height: 56px;
        border: 1px solid #777;
        background: linear-gradient(45deg, transparent 48%, #999 49%, transparent 51%), linear-gradient(-45deg, transparent 48%, #999 49%, transparent 51%);
      }
      .group-card h3 {
        margin: 0 0 0.35rem;
        font-size: 1rem;
      }
      .group-card p {
        margin: 0 0 0.85rem;
        font-size: 0.76rem;
        line-height: 1.4;
      }
      .group-card small {
        font-size: 0.7rem;
      }
      .quick-actions {
        border: 1px solid #777;
        padding: 1rem;
        align-self: start;
      }
      .quick-actions a {
        display: block;
        margin-top: 0.9rem;
        padding: 0.85rem 0.7rem;
        border: 1px solid #777;
        color: #111;
        text-align: center;
        text-decoration: none;
        font-size: 0.8rem;
      }
      .quick-actions a:hover {
        background: #e8e8e8;
      }
      .empty-state,
      .message {
        grid-column: 1 / -1;
      }
      @media (max-width: 760px) {
        .workspace { grid-template-columns: 1fr; }
        .sidebar { flex-direction: row; overflow-x: auto; border-bottom: 1px solid #222; }
        .content-grid, .group-grid { grid-template-columns: 1fr; }
        .quick-actions { order: -1; }
      }
    `,
  ],
})
export class DashboardPage implements OnInit {
  users: User[] = [];
  groups: Group[] = [];
  myGroups: Group[] = [];
  myRequests: AppRequest[] = [];
  selectedUserId: number | null = null;
  currentUser: User | null = null;
  loggedInUser: Omit<User, 'password'> | null = null;
  activeView: DashboardView = 'discover';
  message = '';

  constructor(
    private readonly api: ApiService,
    private readonly session: SessionService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    if (storedUser) {
      try {
        this.loggedInUser = JSON.parse(storedUser) as Omit<User, 'password'>;
      } catch {
        this.loggedInUser = null;
      }
    }

    this.api.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.selectedUserId = this.session.getCurrentUserId() ?? users[0]?.id ?? null;
        this.updateCurrentUser();
        this.loadDiscover();
        this.loadMyGroups();
        this.loadMyRequests();
      },
      error: () => {
        this.message = 'Failed to load users.';
      },
    });
  }

  onUserChange(): void {
    if (this.selectedUserId !== null) {
      this.session.setCurrentUserId(this.selectedUserId);
    }
    this.updateCurrentUser();
    this.loadMyGroups();
    this.loadMyRequests();
  }

  loadDiscover(): void {
    this.api.getGroups().subscribe({
      next: (groups) => {
        this.groups = groups;
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }

  loadMyGroups(): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.getMyGroups(this.selectedUserId).subscribe({
      next: (groups) => {
        this.myGroups = groups;
      },
      error: () => {
        this.message = 'Failed to load your groups.';
      },
    });
  }

  loadMyRequests(): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.getUserRequests(this.selectedUserId).subscribe({
      next: (requests) => {
        this.myRequests = requests;
      },
      error: () => {
        this.message = 'Failed to load your requests.';
      },
    });
  }

  requestJoin(groupId: number): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.createJoinRequest(groupId, this.selectedUserId).subscribe({
      next: () => {
        this.message = 'Join request submitted.';
        this.loadMyRequests();
      },
      error: (error) => {
        this.message = error?.error?.message || 'Join request failed.';
        this.loadMyRequests();
      },
    });
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    void this.router.navigate(['/login']);
  }

  private updateCurrentUser(): void {
    this.currentUser = this.users.find((user) => user.id === this.selectedUserId) ?? null;
  }
}
