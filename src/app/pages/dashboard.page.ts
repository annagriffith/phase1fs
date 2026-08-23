import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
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
        <a class="wordmark" routerLink="/dashboard">Better Chat</a>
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
          <a *ngFor="let group of myGroups" [hidden]="!loggedInUser || !group.adminIds.includes(loggedInUser.id)" [routerLink]="['/group-admin', group.id]">Manage {{ group.name }}</a>
          <a *ngIf="loggedInUser?.role === 'superAdmin'" routerLink="/super-admin">Super Administration</a>
          <a *ngIf="loggedInUser?.role === 'superAdmin'" routerLink="/admin/group-requests">Group Requests</a>
          <a href="#" (click)="$event.preventDefault(); logout()">Logout</a>
        </nav>

        <section class="dashboard-content">
          <div class="content-heading">
            <h1>Welcome, {{ loggedInUser?.firstName || 'User' }}!</h1>
            <p>Role: {{ loggedInUser?.role || 'User' }}</p>
          </div>

          <p *ngIf="message" class="message">{{ message }}</p>

          <div class="content-grid">
            <div *ngIf="loggedInUser?.role !== 'superAdmin'" class="group-content">
              <section class="group-section">
                <div class="section-heading"><h2>My Groups</h2><a routerLink="/groups">View all</a></div>
                <div class="group-grid">
                  <article *ngFor="let group of myGroups.slice(0, 2)" class="group-card">
                    <div class="group-image" aria-hidden="true"></div>
                    <div><h3>{{ group.name }}</h3><p>{{ group.description }}</p><small>Members: {{ group.memberIds.length }}</small><a [routerLink]="['/groups']">Open group</a><a *ngIf="loggedInUser && group.adminIds.includes(loggedInUser.id)" [routerLink]="['/group-admin', group.id]">Manage group</a></div>
                  </article>
                  <p *ngIf="myGroups.length === 0" class="empty-state">You are not a member of any groups yet.</p>
                </div>
              </section>

              <section class="group-section">
                <div class="section-heading"><h2>Available Groups</h2><a routerLink="/groups">Browse all</a></div>
                <div class="group-grid">
                  <article *ngFor="let group of discoverGroups.slice(0, 2)" class="group-card">
                    <div class="group-image" aria-hidden="true"></div>
                    <div><h3>{{ group.name }}</h3><p>{{ group.description }}</p><small>Members: {{ group.memberIds.length }}</small></div>
                  </article>
                </div>
              </section>
            </div>

            <section *ngIf="loggedInUser?.role === 'superAdmin'" class="admin-overview">
              <h2>Administration Overview</h2>
              <p>Review requests, manage system users, and inspect audit records.</p>
              <a routerLink="/admin/group-requests">Review group creation requests</a>
              <a routerLink="/super-admin">Open users and audit logs</a>
            </section>

            <aside class="quick-actions">
              <h2>Quick Actions</h2>
              <ng-container *ngIf="loggedInUser?.role === 'superAdmin'; else userActions">
                <a routerLink="/admin/group-requests">Group Creation Requests</a>
                <a routerLink="/super-admin">Users and Audit Log</a>
              </ng-container>
              <ng-template #userActions>
              <a routerLink="/groups">View My Groups</a>
              <a routerLink="/groups">Browse Groups</a>
              <a routerLink="/dashboard" (click)="activeView = 'myRequests'; loadMyRequests()">Pending Requests</a>
              </ng-template>
            </aside>
          </div>
          <section *ngIf="activeView === 'myRequests'" class="requests-panel">
            <h2>My Requests</h2>
            <p *ngIf="myRequests.length === 0">No requests submitted yet.</p>
            <article *ngFor="let request of myRequests" class="request-row">
              <strong>{{ requestLabel(request) }}</strong>
              <span class="status" [class.pending-status]="request.status === 'pending'" [class.approved-status]="request.status === 'approved'" [class.rejected-status]="request.status === 'rejected'">{{ request.status }}</span>
              <span *ngIf="request.rejectionReason">Reason: {{ request.rejectionReason }}</span>
            </article>
          </section>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .dashboard-shell {
        min-height: 100vh;
        color: #17202a;
        background: #f4f7f9;
      }
      .topbar {
        height: 60px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 3.2%;
        border: 0;
        background: #ffffff;
        box-shadow: 0 1px 0 #dfe5ea;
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
        background: #ffffff;
        border-right: 1px solid #dfe5ea;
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
        border: 1px solid #dfe5ea;
        border-radius: 12px;
        background: #ffffff;
        box-shadow: 0 8px 20px rgba(23, 32, 42, 0.05);
        box-sizing: border-box;
      }
      .group-image {
        width: 56px;
        height: 56px;
        border: 1px solid #777;
        border-radius: 10px;
        background: #eaf1ff;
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
        border: 1px solid #dfe5ea;
        border-radius: 12px;
        background: #ffffff;
        padding: 1rem;
        align-self: start;
      }
      .admin-overview {
        border: 1px solid #dfe5ea;
        border-radius: 12px;
        background: #ffffff;
        padding: 1rem;
      }
      .admin-overview a {
        display: block;
        margin-top: 1rem;
        color: #111;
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
      .requests-panel {
        margin-top: 2rem;
        padding: 1.25rem;
        border: 1px solid #dfe5ea;
        border-radius: 12px;
        background: #ffffff;
      }
      .request-row {
        display: grid;
        grid-template-columns: minmax(150px, 1.2fr) 110px 2fr;
        gap: 1rem;
        align-items: center;
        padding: 0.9rem 0;
        border-top: 1px solid #dfe5ea;
        font-size: 0.85rem;
      }
      .status {
        width: fit-content;
        padding: 0.25rem 0.55rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: capitalize;
      }
      .pending-status { background: #fff4d6; color: #8a5a00; }
      .approved-status { background: #dff7ea; color: #176b45; }
      .rejected-status { background: #ffe4e1; color: #a4261c; }
      .empty-state,
      .message {
        grid-column: 1 / -1;
      }
      @media (max-width: 760px) {
        .workspace { grid-template-columns: 1fr; }
        .sidebar { flex-direction: row; overflow-x: auto; border-bottom: 1px solid #222; }
        .content-grid, .group-grid { grid-template-columns: 1fr; }
        .quick-actions { order: -1; }
        .request-row { grid-template-columns: 1fr; gap: 0.4rem; }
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

  get discoverGroups(): Group[] {
    const memberGroupIds = new Set(this.myGroups.map((group) => group.id));
    return this.groups.filter((group) => !memberGroupIds.has(group.id));
  }

  constructor(
    private readonly api: ApiService,
    private readonly session: SessionService,
    private readonly router: Router,
    private readonly changeDetector: ChangeDetectorRef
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
        this.selectedUserId = this.loggedInUser?.id ?? this.session.getCurrentUserId() ?? null;
        this.updateCurrentUser();
        this.loadDiscover();
        this.loadMyGroups();
        this.loadMyRequests();
        this.changeDetector.markForCheck();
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
        this.changeDetector.markForCheck();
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
        this.changeDetector.markForCheck();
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
        this.changeDetector.markForCheck();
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

  requestLabel(request: AppRequest): string {
    if (request.type === 'joinGroup') return 'Join request';
    if (request.type === 'createGroup') return request.proposedName || 'New group request';
    if (request.type === 'createChannel') return request.proposedName || 'Channel request';
    if (request.type === 'deleteGroup') return 'Group deletion request';
    if (request.type === 'deleteUser') return 'System user request';
    return 'Member report';
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    void this.router.navigate(['/login']);
  }

  private updateCurrentUser(): void {
    this.currentUser = this.users.find((user) => user.id === this.selectedUserId) ?? null;
  }
}
