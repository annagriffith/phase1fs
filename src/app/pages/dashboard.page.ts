import { CommonModule } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';
import { Group } from '../models/group';
import { AppRequest } from '../models/request';
import { User } from '../models/user';
import { AuthenticatedShellComponent } from '../authenticated-shell.component';
import { SessionService } from '../services/session.service';

type DashboardView = 'discover' | 'myGroups' | 'myRequests';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, RouterLink, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
            <div class="page-header">
              <h1>Welcome back, {{ loggedInUser()?.firstName || 'User' }}!</h1>
              <p class="page-subtitle">Manage your groups, chats, requests, and settings.</p>
            </div>

            <div *ngIf="loggedInUser()?.role !== 'superAdmin'" class="dashboard-grid">
              <a class="stat-card" routerLink="/groups">
                <div class="stat-icon stat-icon-orange" aria-hidden="true">G</div>
                <div><div class="stat-number">{{ myGroups().length }}</div><div class="stat-label">My Groups</div><small>Groups you are a member of</small></div>
              </a>
              <a class="stat-card" routerLink="/requests">
                <div class="stat-icon stat-icon-purple" aria-hidden="true">R</div>
                <div><div class="stat-number">{{ pendingRequests().length }}</div><div class="stat-label">Pending Requests</div><small>Requests awaiting your action</small></div>
              </a>
              <a class="stat-card" routerLink="/groups">
                <div class="stat-icon stat-icon-green" aria-hidden="true">G</div>
                <div><div class="stat-number">{{ discoverGroups().length }}</div><div class="stat-label">Available Groups</div><small>Groups you can join</small></div>
              </a>
            </div>

            <div *ngIf="message()" class="dashboard-message">{{ message() }}</div>
            <div *ngIf="loading()" class="loading-state" role="status">Loading your workspace...</div>

            <div *ngIf="!loading() && loggedInUser()?.role !== 'superAdmin'" class="section">
              <h2>Your Groups</h2>
              <div class="group-list">
                <div *ngIf="myGroups().length === 0" class="empty-state">
                  <p>No groups yet. <a routerLink="/groups">Join a group</a></p>
                </div>
                <div *ngFor="let group of myGroups().slice(0, 3)" class="group-item card">
                  <div class="group-row-main"><div class="group-icon" aria-hidden="true">{{ groupInitial(group.name) }}</div><div><h3>{{ group.name }}</h3><p>{{ group.description }}</p></div></div>
                  <div class="group-row-footer"><small>{{ group.memberIds.length }} {{ group.memberIds.length === 1 ? 'member' : 'members' }}</small><a class="card-action" routerLink="/groups">Open group</a></div>
                </div>
              </div>
              <div *ngIf="myGroups().length > 3" class="section-footer">
                <a routerLink="/groups">View all groups</a>
              </div>
            </div>

            <div *ngIf="!loading() && loggedInUser()?.role !== 'superAdmin'" class="section">
              <h2>Pending Requests</h2>
              <div *ngIf="pendingRequests().length === 0" class="empty-state">
                <p>No pending requests</p>
              </div>
              <div *ngIf="pendingRequests().length > 0" class="request-list">
                <div *ngFor="let request of pendingRequests()" class="request-item card">
                  <div class="request-icon" aria-hidden="true">R</div><div class="request-header">
                    <span class="request-title">{{ requestLabel(request) }}</span>
                    <span class="status-badge" [ngClass]="'status-' + request.status">{{ request.status | titlecase }}</span>
                  </div>
                  <small *ngIf="request.rejectionReason">Reason: {{ request.rejectionReason }}</small>
                </div>
              </div>
              <a class="section-action" routerLink="/requests">View requests</a>
            </div>

            <section *ngIf="!loading() && loggedInUser()?.role !== 'superAdmin'" class="community-banner">
              <div class="banner-icon" aria-hidden="true">i</div>
              <div><strong>Create a new community</strong><p>Can't find the right group? Submit a request to create a new one.</p></div>
              <a class="banner-action" routerLink="/request-group">Request New Group</a>
            </section>

            <section *ngIf="!loading() && loggedInUser()?.role === 'superAdmin'" class="admin-overview">
              <h2>Pending Actions</h2>
              <div class="pending-actions-list">
                <div class="pending-actions-row">
                  <span>Group Requests</span>
                  <span class="pending-actions-count">{{ pendingGroupRequestCount() }}</span>
                  <a routerLink="/admin/group-requests">Review</a>
                </div>
                <div class="pending-actions-row">
                  <span>User Reports</span>
                  <span class="pending-actions-count">{{ pendingUserReportCount() }}</span>
                  <a routerLink="/super-admin">Review</a>
                </div>
                <div class="pending-actions-row">
                  <span>Deletion Requests</span>
                  <span class="pending-actions-count">{{ pendingDeletionRequestCount() }}</span>
                  <a routerLink="/super-admin">Review</a>
                </div>
              </div>
            </section>

            <section *ngIf="!loading() && loggedInUser()?.role === 'superAdmin'" class="admin-overview">
              <h2>System overview</h2>
              <div class="admin-overview-grid">
                <a routerLink="/super-admin"><strong>Users</strong><span>Manage system users and roles</span></a>
                <a routerLink="/admin/group-requests"><strong>Group requests</strong><span>Review pending group requests</span></a>
                <a routerLink="/super-admin"><strong>Audit log</strong><span>Review recent system activity</span></a>
              </div>
            </section>
    </app-authenticated-shell>
  `,
  styles: [
    `
      .page-header {
        margin-bottom: var(--section-spacing);
      }

      .page-header h1 {
        font-size: 28px;
        font-weight: 700;
        margin: 0 0 8px 0;
      }

      .page-header h1 span { color: var(--primary-orange); }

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
        display: block;
        display: flex;
        align-items: center;
        gap: 18px;
        color: inherit;
        text-decoration: none;
        transition: border-color 160ms ease, transform 160ms ease;
        background: var(--bg-white);
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-lg);
        padding: 20px;
        text-align: left;
      }

      .stat-card:hover {
        border-color: var(--primary-orange);
        transform: translateY(-2px);
      }

      .card-action,
      .section-action {
        display: inline-block;
        margin-top: 12px;
        color: var(--primary-orange);
        font-size: 13px;
        font-weight: 600;
        text-decoration: none;
      }

      .card-action:hover,
      .section-action:hover {
        text-decoration: underline;
      }

      .dashboard-message {
        margin-bottom: var(--section-spacing);
        padding: 12px 14px;
        border: 1px solid var(--orange-light);
        border-radius: var(--radius-md);
        background: var(--orange-soft);
        color: #7C2D12;
      }

      .community-banner { display: flex; align-items: center; gap: 14px; margin-top: 24px; padding: 18px; border: 1px solid #C9D7FF; border-radius: var(--radius-lg); background: #F5F8FF; color: #214D9B; }
      .community-banner > div:nth-child(2) { flex: 1; }
      .community-banner strong { display: block; margin-bottom: 4px; }
      .community-banner p { margin: 0; color: #526B9E; font-size: 13px; }
      .banner-icon { width: 40px; height: 40px; flex: 0 0 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px; background: #4F46E5; color: #fff; font-weight: 700; font-size: 20px; }
      .banner-action { display: inline-flex; align-items: center; padding: 11px 14px; border-radius: var(--radius-md); background: #4F46E5; color: #fff; text-decoration: none; font-size: 13px; font-weight: 700; white-space: nowrap; }
      .banner-action:hover { background: #4338CA; }

      .admin-overview { margin-top: 24px; }
      .admin-overview h2 { margin-bottom: 14px; }
      .admin-overview-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
      .admin-overview-grid a { display: flex; flex-direction: column; gap: 5px; padding: 16px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-lg); background: var(--bg-white); color: var(--dark); text-decoration: none; }
      .admin-overview-grid a:hover { border-color: var(--primary-orange); }
      .admin-overview-grid span { color: var(--grey); font-size: 12px; }

      .pending-actions-list { display: flex; flex-direction: column; gap: 8px; }
      .pending-actions-row { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-lg); background: var(--bg-white); }
      .pending-actions-row span:first-child { flex: 1; font-weight: 600; }
      .pending-actions-count { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; padding: 0 6px; border-radius: 12px; background: var(--orange-soft); color: var(--primary-orange); font-weight: 700; font-size: 13px; }
      .pending-actions-row a { color: var(--primary-orange); text-decoration: none; font-weight: 600; font-size: 13px; }
      .pending-actions-row a:hover { text-decoration: underline; }

      .stat-number {
        font-size: 32px;
        font-weight: 700;
        color: var(--primary-orange);
        margin-bottom: 8px;
      }

      .stat-label {
        font-size: 14px;
        font-weight: 700;
        color: var(--dark);
      }

      .stat-card small { display: block; margin-top: 6px; font-size: 12px; }
      .stat-icon { width: 60px; height: 60px; flex: 0 0 60px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; font-size: 28px; }
      .stat-icon-orange { background: #FFF0E4; color: var(--primary-orange); }
      .stat-icon-purple { background: #F0EEFF; color: #4F46E5; }
      .stat-icon-green { background: #E4F7EC; color: #16A34A; }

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

      .group-item { display: flex; flex-direction: column; gap: 14px; }
      .group-row-main { display: flex; align-items: center; gap: 14px; }
      .group-icon { width: 44px; height: 44px; flex: 0 0 44px; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px; background: #F0EEFF; color: #4F46E5; font-weight: 700; }
      .group-row-main h3 { margin: 0 0 4px; }
      .group-row-main p { margin: 0; }
      .group-row-footer { display: flex; align-items: center; justify-content: space-between; padding-top: 12px; border-top: 1px solid var(--grey-lighter); }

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

      .request-item { position: relative; display: flex; align-items: center; gap: 12px; min-height: 68px; }
      .request-header { flex: 1; }
      .request-icon { width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: #FFF4D6; color: #D97706; font-size: 22px; }
      .request-arrow { font-size: 28px; color: var(--charcoal); }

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
      }

      @media (max-width: 768px) {
        .dashboard-grid {
          grid-template-columns: 1fr;
        }

        .group-list,
        .request-list {
          grid-template-columns: 1fr;
        }

        .community-banner { align-items: flex-start; flex-wrap: wrap; }
        .banner-action { width: 100%; justify-content: center; }
        .admin-overview-grid { grid-template-columns: 1fr; }
        .pending-actions-row { flex-wrap: wrap; }
      }
    `,
  ],
})
export class DashboardPage implements OnInit {
  groups = signal<Group[]>([]);
  myGroups = signal<Group[]>([]);
  myRequests = signal<AppRequest[]>([]);
  loggedInUser = signal<Omit<User, 'password'> | null>(null);
  activeView: DashboardView = 'discover';
  message = signal('');
  loading = signal(true);
  private pendingLoads = 0;
  pendingGroupRequestCount = signal(0);
  pendingUserReportCount = signal(0);
  pendingDeletionRequestCount = signal(0);

  pendingRequests = computed(() => this.myRequests().filter((request) => request.status === 'pending'));

  discoverGroups = computed(() => {
    const memberGroupIds = new Set(this.myGroups().map((group) => group.id));
    return this.groups().filter((group) => !memberGroupIds.has(group.id));
  });

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    if (storedUser) {
      try {
        this.loggedInUser.set(JSON.parse(storedUser) as Omit<User, 'password'>);
      } catch {
        this.loggedInUser.set(null);
      }
    }

    if (!this.loggedInUser()?.id) {
      this.message.set('Unable to identify the current user.');
      return;
    }
    this.loadDiscover();
    this.loadMyGroups();
    this.loadMyRequests();

    if (this.loggedInUser()?.role === 'superAdmin') {
      this.loadPendingActionCounts();
    }
  }

  loadPendingActionCounts(): void {
    const requesterId = this.loggedInUser()!.id;
    this.api.getAdminGroupRequests(requesterId).subscribe({ next: (requests) => this.pendingGroupRequestCount.set(requests.length) });
    this.api.getUserReports(requesterId).subscribe({ next: (reports) => this.pendingUserReportCount.set(reports.length) });
    this.api.getGroupDeletionRequests(requesterId).subscribe({ next: (requests) => this.pendingDeletionRequestCount.set(requests.length) });
  }

  loadDiscover(): void {
    this.pendingLoads++;
    this.api.getGroups().subscribe({
      next: (groups) => {
        this.groups.set(groups);
      },
      error: () => {
        this.message.set('Failed to load groups.');
        this.finishLoad();
      },
      complete: () => this.finishLoad(),
    });
  }

  loadMyGroups(): void {
    if (!this.loggedInUser()?.id) {
      return;
    }

    this.pendingLoads++;
    this.api.getMyGroups(this.loggedInUser()!.id).subscribe({
      next: (groups) => {
        this.myGroups.set(groups);
      },
      error: () => {
        this.message.set('Failed to load your groups.');
        this.finishLoad();
      },
      complete: () => this.finishLoad(),
    });
  }

  loadMyRequests(): void {
    if (!this.loggedInUser()?.id) {
      return;
    }

    this.pendingLoads++;
    this.api.getUserRequests(this.loggedInUser()!.id).subscribe({
      next: (requests) => {
        this.myRequests.set(requests);
      },
      error: () => {
        this.message.set('Failed to load your requests.');
        this.finishLoad();
      },
      complete: () => this.finishLoad(),
    });
  }

  private finishLoad(): void {
    this.pendingLoads = Math.max(0, this.pendingLoads - 1);
    if (this.pendingLoads === 0) this.loading.set(false);
  }

  requestJoin(groupId: number): void {
    if (!this.loggedInUser()?.id) {
      return;
    }

    this.api.createJoinRequest(groupId, this.loggedInUser()!.id).subscribe({
      next: () => {
        this.message.set('Join request submitted.');
        this.loadMyRequests();
      },
      error: (error) => {
        this.message.set(error?.error?.message || 'Join request failed.');
        this.loadMyRequests();
      },
    });
  }

  requestLabel(request: AppRequest): string {
    if (request.type === 'joinGroup') return 'Join request';
    if (request.type === 'createGroup') return request.proposedName || 'New group request';
    if (request.type === 'createChannel') return request.proposedName || 'Channel request';
    if (request.type === 'deleteGroup') return 'Group deletion request';
    return 'Member report';
  }

  groupInitial(name: string): string { return name.trim().charAt(0).toUpperCase() || 'G'; }

  getUserRoleLabel(): string {
    const role = this.loggedInUser()?.role;
    if (role === 'superAdmin') return 'Super Admin';
    return 'Member';
  }

  logout(): void {
    this.session.clear();
    void this.router.navigate(['/login']);
  }
}
