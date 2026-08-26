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
    <main class="app-shell">
      <header class="topbar">
        <div class="topbar-brand">
          <div class="topbar-brand-icon">B</div>
          <span>Better Chat</span>
        </div>

        <div class="topbar-tools">
          <button class="icon-button" type="button" aria-label="Notifications">🔔</button>
          <div class="user-avatar">{{ loggedInUser?.firstName?.charAt(0) || 'U' }}</div>
          <div class="user-info">
            <span>{{ loggedInUser?.firstName || 'User' }}</span>
            <span class="role-badge">{{ getUserRoleLabel() }}</span>
          </div>
        </div>
      </header>

      <div class="workspace">
        <nav class="sidebar" aria-label="Main navigation">
          <div class="sidebar-brand">
            <div class="sidebar-brand-icon">B</div>
            <span class="sidebar-brand-text">Better Chat</span>
          </div>

          <div class="nav-list">
            <a routerLink="/dashboard" class="nav-link active">
              <span class="nav-icon">📊</span>
              <span>Dashboard</span>
            </a>
            <a routerLink="/groups" class="nav-link">
              <span class="nav-icon">👥</span>
              <span>Groups</span>
            </a>
            <a routerLink="/request-group" class="nav-link">
              <span class="nav-icon">➕</span>
              <span>Requests</span>
            </a>
            <a routerLink="/profile" class="nav-link">
              <span class="nav-icon">⚙️</span>
              <span>Settings</span>
            </a>

            <a *ngIf="loggedInUser?.role === 'superAdmin'" routerLink="/super-admin" class="nav-link">
              <span class="nav-icon">👑</span>
              <span>Super Admin</span>
            </a>

            <a href="#" class="nav-link nav-link-logout" (click)="$event.preventDefault(); logout()">
              <span class="nav-icon">🚪</span>
              <span>Logout</span>
            </a>
          </div>
        </nav>

        <section class="content">
          <div class="main-content">
            <div class="page-header">
              <h1>Welcome, {{ loggedInUser?.firstName || 'User' }}</h1>
              <p class="page-subtitle">Manage your groups, chats, and settings</p>
            </div>

            <div class="dashboard-grid">
              <div class="stat-card">
                <div class="stat-number">{{ myGroups.length }}</div>
                <div class="stat-label">My Groups</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">{{ myRequests.length }}</div>
                <div class="stat-label">Pending Requests</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">{{ discoverGroups.length }}</div>
                <div class="stat-label">Available Groups</div>
              </div>
            </div>

            <div class="section">
              <h2>Your Groups</h2>
              <div class="group-list">
                <div *ngIf="myGroups.length === 0" class="empty-state">
                  <p>No groups yet. <a routerLink="/groups">Join a group</a></p>
                </div>
                <div *ngFor="let group of myGroups.slice(0, 3)" class="group-item card">
                  <h3>{{ group.name }}</h3>
                  <p>{{ group.description }}</p>
                  <small>{{ group.memberIds.length }} members</small>
                </div>
              </div>
              <div *ngIf="myGroups.length > 3" class="section-footer">
                <a routerLink="/groups">View all groups →</a>
              </div>
            </div>

            <div class="section">
              <h2>Pending Requests</h2>
              <div *ngIf="myRequests.length === 0" class="empty-state">
                <p>No pending requests</p>
              </div>
              <div *ngIf="myRequests.length > 0" class="request-list">
                <div *ngFor="let request of myRequests" class="request-item card">
                  <div class="request-header">
                    <span class="request-title">{{ requestLabel(request) }}</span>
                    <span class="status-badge" [ngClass]="'status-' + request.status">{{ request.status | titlecase }}</span>
                  </div>
                  <small *ngIf="request.rejectionReason">Reason: {{ request.rejectionReason }}</small>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .app-shell {
        display: flex;
        flex-direction: column;
        min-height: 100vh;
      }

      .topbar {
        height: var(--header-height);
        background-color: var(--bg-white);
        border-bottom: 1px solid var(--grey-lighter);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 var(--content-padding);
        position: sticky;
        top: 0;
        z-index: 100;
      }

      .topbar-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 16px;
        font-weight: 600;
        color: var(--dark);
      }

      .topbar-brand-icon {
        width: 32px;
        height: 32px;
        border-radius: var(--radius-md);
        background: linear-gradient(135deg, var(--primary-orange), var(--orange-light));
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
      }

      .topbar-tools {
        display: flex;
        align-items: center;
        gap: 16px;
      }

      .icon-button {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        padding: 8px;
        border-radius: var(--radius-md);
        transition: background-color 160ms ease;
      }

      .icon-button:hover {
        background-color: var(--bg-light);
      }

      .user-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: linear-gradient(135deg, var(--primary-orange), var(--orange-light));
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 600;
        font-size: 14px;
      }

      .user-info {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--dark);
        font-size: 14px;
      }

      .role-badge {
        font-size: 11px;
        color: var(--grey);
        background-color: var(--bg-light);
        padding: 2px 6px;
        border-radius: var(--radius-sm);
      }

      .workspace {
        display: flex;
        flex: 1;
      }

      .sidebar {
        width: var(--sidebar-width);
        background-color: var(--bg-white);
        border-right: 1px solid var(--grey-lighter);
        padding: var(--content-padding);
        display: flex;
        flex-direction: column;
        gap: 24px;
        overflow-y: auto;
      }

      .sidebar-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 8px;
        padding-bottom: 16px;
        border-bottom: 1px solid var(--grey-lighter);
      }

      .sidebar-brand-icon {
        width: 36px;
        height: 36px;
        border-radius: var(--radius-md);
        background: linear-gradient(135deg, var(--primary-orange), var(--orange-light));
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 14px;
      }

      .sidebar-brand-text {
        font-size: 14px;
        font-weight: 600;
        color: var(--dark);
      }

      .nav-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex: 1;
      }

      .nav-link {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        color: var(--charcoal);
        text-decoration: none;
        border-radius: var(--radius-md);
        font-size: 14px;
        font-weight: 500;
        transition: all 160ms ease;
        border-left: 3px solid transparent;
      }

      .nav-link:hover {
        background-color: var(--bg-light);
        color: var(--primary-orange);
      }

      .nav-link.active {
        background-color: var(--orange-soft);
        color: var(--primary-orange);
        border-left-color: var(--primary-orange);
        font-weight: 600;
      }

      .nav-icon {
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
      }

      .nav-link-logout {
        margin-top: auto;
        border-top: 1px solid var(--grey-lighter);
        padding-top: 16px;
      }

      .content {
        flex: 1;
        display: flex;
        flex-direction: column;
        padding: var(--content-padding);
        overflow-y: auto;
      }

      .main-content {
        max-width: var(--max-content-width);
        margin: 0 auto;
        width: 100%;
      }

      .page-header {
        margin-bottom: var(--section-spacing);
      }

      .page-header h1 {
        font-size: 28px;
        font-weight: 700;
        margin: 0 0 8px 0;
      }

      .page-subtitle {
        font-size: 14px;
        color: var(--grey);
        margin: 0;
      }

      .dashboard-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 16px;
        margin-bottom: var(--section-spacing);
      }

      .stat-card {
        background: var(--bg-white);
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-lg);
        padding: 20px;
        text-align: center;
      }

      .stat-number {
        font-size: 32px;
        font-weight: 700;
        color: var(--primary-orange);
        margin-bottom: 8px;
      }

      .stat-label {
        font-size: 14px;
        color: var(--grey);
      }

      .section {
        margin-bottom: var(--section-spacing);
      }

      .section h2 {
        font-size: 20px;
        font-weight: 600;
        margin: 0 0 16px 0;
      }

      .group-list,
      .request-list {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 16px;
      }

      .group-item,
      .request-item {
        background: var(--bg-white);
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-lg);
        padding: 16px;
      }

      .group-item h3,
      .request-item h3 {
        margin: 0 0 8px 0;
        font-size: 16px;
        font-weight: 600;
      }

      .group-item p {
        font-size: 14px;
        color: var(--grey);
        margin: 0 0 12px 0;
      }

      .group-item small {
        font-size: 12px;
        color: var(--grey);
      }

      .request-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }

      .request-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--dark);
      }

      .status-badge {
        display: inline-block;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: var(--radius-sm);
        text-transform: capitalize;
      }

      .status-pending {
        background-color: var(--warning-light);
        color: #78350F;
      }

      .status-approved {
        background-color: var(--success-light);
        color: #065F46;
      }

      .status-rejected {
        background-color: var(--danger-light);
        color: #7F1D1D;
      }

      .empty-state {
        text-align: center;
        padding: 40px 20px;
        color: var(--grey);
      }

      .empty-state a {
        color: var(--primary-orange);
        text-decoration: none;
        font-weight: 600;
      }

      .empty-state a:hover {
        text-decoration: underline;
      }

      .section-footer {
        text-align: center;
        margin-top: 16px;
      }

      .section-footer a {
        color: var(--primary-orange);
        text-decoration: none;
        font-weight: 500;
      }

      .section-footer a:hover {
        text-decoration: underline;
      }

      @media (max-width: 1024px) {
        .sidebar {
          width: 180px;
          padding: 16px;
        }
      }

      @media (max-width: 768px) {
        .workspace {
          flex-direction: column;
        }

        .sidebar {
          width: 100%;
          border-right: none;
          border-bottom: 1px solid var(--grey-lighter);
          flex-direction: row;
          overflow-x: auto;
          gap: 0;
          padding: 0;
        }

        .sidebar-brand {
          display: none;
        }

        .nav-list {
          flex-direction: row;
          gap: 0;
          width: 100%;
        }

        .nav-link {
          border-left: none;
          border-bottom: 3px solid transparent;
          border-radius: 0;
          padding: 12px 20px;
        }

        .nav-link.active {
          border-bottom-color: var(--primary-orange);
          border-left: none;
        }

        .nav-link-logout {
          border-top: none;
          padding-top: 12px;
        }

        .dashboard-grid {
          grid-template-columns: 1fr;
        }

        .group-list,
        .request-list {
          grid-template-columns: 1fr;
        }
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

  getUserRoleLabel(): string {
    const role = this.loggedInUser?.role;
    if (role === 'superAdmin') return 'Super Admin';
    if (role === 'groupAdmin') return 'Group Admin';
    return 'Member';
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    void this.router.navigate(['/login']);
  }

  private updateCurrentUser(): void {
    this.currentUser = this.users.find((user) => user.id === this.selectedUserId) ?? null;
  }
}
