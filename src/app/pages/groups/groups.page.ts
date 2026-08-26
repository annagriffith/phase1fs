import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Group } from '../../models/group';
import { Channel } from '../../models/channel';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-groups-page',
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
          <div class="user-avatar">U</div>
          <div class="user-info">
            <span>User</span>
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
            <a routerLink="/dashboard" class="nav-link">
              <span class="nav-icon">📊</span>
              <span>Dashboard</span>
            </a>
            <a routerLink="/groups" class="nav-link active">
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
            <a href="#" class="nav-link nav-link-logout" (click)="$event.preventDefault(); logout()">
              <span class="nav-icon">🚪</span>
              <span>Logout</span>
            </a>
          </div>
        </nav>

        <section class="content">
          <div class="main-content">
            <div class="page-header">
              <h1>Groups</h1>
              <p class="page-subtitle">Discover communities and join conversations</p>
            </div>

            <div class="search-controls">
              <input class="search-input" [(ngModel)]="searchTerm" placeholder="Search groups..." aria-label="Search groups" />
              <button type="button" class="btn-primary" routerLink="/request-group">Request Group</button>
            </div>

            <div *ngIf="message" class="alert alert-error">{{ message }}</div>

            <div class="group-grid">
              <article *ngFor="let group of filteredGroups" class="group-card card">
                <h3>{{ group.name }}</h3>
                <p>{{ group.description }}</p>
                <div class="group-footer">
                  <small>{{ group.memberIds.length }} members • Min. age {{ group.minimumAge }}</small>
                </div>
                <div *ngIf="isMember(group)" class="member-tools">
                  <div class="channel-links" *ngIf="channelsByGroup[group.id]?.length; else noChannels">
                    <a *ngFor="let channel of channelsByGroup[group.id]" [routerLink]="['/chat-room', group.id, channel.id]"># {{ channel.name }}</a>
                  </div>
                  <ng-template #noChannels><small>No chat rooms yet.</small></ng-template>
                  <button type="button" class="btn-secondary" (click)="proposeChannel(group.id)">Propose Channel</button>
                  <a *ngIf="isAdmin(group)" class="admin-link" [routerLink]="['/group-admin', group.id]">Manage Group</a>
                </div>
                <div class="group-actions">
                  <span *ngIf="isPending(group)" class="badge badge-pending">Pending</span>
                  <span *ngIf="!isMember(group) && !isPending(group) && !isEligible(group)" class="badge badge-unavailable">Age restricted</span>
                  <button *ngIf="!isMember(group) && !isPending(group) && isEligible(group)" type="button" class="btn-primary" (click)="requestJoin(group.id)">Request to Join</button>
                  <button *ngIf="isMember(group)" type="button" class="btn-secondary" (click)="viewGroup(group.id)">View Group</button>
                </div>
              </article>
            </div>

            <div *ngIf="filteredGroups.length === 0" class="empty-state">
              <p>No groups found</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      /* Reuse app-shell layout styles from app.css */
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

      .search-controls {
        display: flex;
        gap: 12px;
        margin-bottom: 24px;
      }

      .search-input {
        flex: 1;
        padding: 12px 14px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        font-size: 14px;
        height: 44px;
      }

      .search-input:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      .btn-primary {
        background-color: var(--primary-orange);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        padding: 10px 16px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        height: 44px;
        white-space: nowrap;
      }

      .btn-primary:hover {
        background-color: #EA580C;
      }

      .btn-secondary {
        background-color: transparent;
        border: 1px solid var(--primary-orange);
        color: var(--primary-orange);
        border-radius: var(--radius-md);
        padding: 8px 12px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        height: auto;
      }

      .btn-secondary:hover {
        background-color: var(--orange-soft);
      }

      .alert {
        padding: 12px 14px;
        border-radius: var(--radius-md);
        font-size: 14px;
        margin-bottom: 16px;
      }

      .alert-error {
        background-color: var(--danger-light);
        color: #7F1D1D;
      }

      .group-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 16px;
      }

      .group-card {
        background: var(--bg-white);
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-lg);
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .group-card h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
      }

      .group-card p {
        margin: 0;
        font-size: 14px;
        color: var(--grey);
      }

      .group-footer {
        font-size: 12px;
        color: var(--grey);
      }

      .group-actions {
        display: flex;
        gap: 8px;
      }

      .member-tools {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding-top: 4px;
        border-top: 1px solid var(--grey-lighter);
      }

      .channel-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .channel-links a,
      .admin-link {
        color: var(--primary-orange);
        font-size: 13px;
        font-weight: 600;
        text-decoration: none;
      }

      .channel-links a:hover,
      .admin-link:hover {
        text-decoration: underline;
      }

      .group-actions button {
        flex: 1;
        padding: 8px 12px;
        font-size: 14px;
      }

      .badge {
        display: inline-block;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: var(--radius-sm);
        text-transform: capitalize;
      }

      .badge-pending {
        background-color: var(--warning-light);
        color: #78350F;
      }

      .badge-unavailable {
        background-color: var(--danger-light);
        color: #7F1D1D;
      }

      .empty-state {
        text-align: center;
        padding: 60px 20px;
        color: var(--grey);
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

        .search-controls {
          flex-direction: column;
        }

        .btn-primary {
          width: 100%;
        }

        .group-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class GroupsPage implements OnInit {
  myGroups: Group[] = [];
  availableGroups: Group[] = [];
  message = '';
  currentUserId: number | null = null;
  currentUserAge: number | null = null;
  channelsByGroup: Record<number, Channel[]> = {};
  pendingGroupIds = new Set<number>();
  searchTerm = '';

  constructor(
    private readonly api: ApiService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number; age?: number }) : null;
    this.currentUserId = currentUser?.id ?? null;
    this.currentUserAge = currentUser?.age ?? null;

    if (!currentUser) {
      this.message = 'Unable to identify the current user.';
      return;
    }

    this.api.getGroups().subscribe({
      next: (groups) => {
        this.myGroups = groups.filter((group) => group.memberIds.includes(currentUser.id));
        this.availableGroups = groups.filter((group) => !group.memberIds.includes(currentUser.id));
        this.myGroups.forEach((group) => this.api.getChannels(group.id, currentUser.id).subscribe({ next: (channels) => { this.channelsByGroup[group.id] = channels; this.changeDetector.markForCheck(); } }));
        this.api.getUserRequests(currentUser.id).subscribe({ next: (requests) => { this.pendingGroupIds = new Set(requests.filter((request) => request.type === 'joinGroup' && request.status === 'pending' && request.groupId).map((request) => request.groupId as number)); this.changeDetector.markForCheck(); } });
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }

  isMember(group: Group): boolean { return this.currentUserId !== null && group.memberIds.includes(this.currentUserId); }
  isAdmin(group: Group): boolean { return this.currentUserId !== null && (group.adminIds || []).includes(this.currentUserId); }
  isPending(group: Group): boolean { return this.pendingGroupIds.has(group.id); }
  isEligible(group: Group): boolean { return this.currentUserAge === null || this.currentUserAge >= Number(group.minimumAge || 0); }
  get filteredGroups(): Group[] {
    const term = this.searchTerm.trim().toLowerCase();
    const groups = this.myGroups.concat(this.availableGroups);
    return term ? groups.filter((group) => `${group.name} ${group.description}`.toLowerCase().includes(term)) : groups;
  }

  requestJoin(groupId: number): void {
    if (!this.currentUserId) return;
    this.api.createJoinRequest(groupId, this.currentUserId).subscribe({
      next: () => { this.pendingGroupIds.add(groupId); this.message = 'Join request submitted. It is pending admin review.'; this.changeDetector.markForCheck(); },
      error: (error) => { this.message = error?.error?.message || 'Join request failed.'; },
    });
  }

  joinChannel(groupId: number, channelId: number): void {
    if (!this.currentUserId) return;
    this.api.joinChannel(groupId, channelId, this.currentUserId).subscribe({
      next: (channel) => { this.channelsByGroup[groupId] = (this.channelsByGroup[groupId] || []).map((item) => item.id === channel.id ? channel : item); this.message = 'Joined channel.'; this.changeDetector.markForCheck(); },
      error: (error) => { this.message = error?.error?.message || 'Channel join failed.'; },
    });
  }

  proposeChannel(groupId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const user = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;
    if (!user) return;
    const name = window.prompt('Channel name') || '';
    const description = window.prompt('Channel description') || '';
    if (!name || !description) return;
    this.api.requestChannel(groupId, user.id, { name, description }).subscribe({
      next: () => { this.message = 'Channel request submitted.'; },
      error: (error) => { this.message = error?.error?.message || 'Failed to submit channel request.'; },
    });
  }

  viewGroup(groupId: number): void {
    const channel = (this.channelsByGroup[groupId] || [])[0];
    if (!channel) {
      this.message = 'This group has no chat rooms yet.';
      return;
    }
    window.location.href = `/chat-room/${groupId}/${channel.id}`;
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    window.location.href = '/login';
  }
}
