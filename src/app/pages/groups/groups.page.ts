import { CommonModule } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Group } from '../../models/group';
import { Channel } from '../../models/channel';
import { ApiService } from '../../services/api.service';
import { AuthenticatedShellComponent } from '../../authenticated-shell.component';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
            <div class="page-header">
              <h1>Groups</h1>
              <p class="page-subtitle">Discover communities and join conversations</p>
            </div>

            <div class="search-controls">
              <input class="search-input" [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)" placeholder="Search groups..." aria-label="Search groups" />
              <button type="button" class="btn-primary request-button" routerLink="/request-group"><span aria-hidden="true">+</span> Request Group</button>
            </div>

            <div class="results-summary"><strong>{{ filteredGroups().length }}</strong> communities available</div>

            <div *ngIf="message()" class="alert alert-error">{{ message() }}</div>

            <div class="group-grid">
              <article *ngFor="let group of filteredGroups()" class="group-card card">
                <div class="group-card-header">
                  <div class="group-title">
                    <div class="group-icon" aria-hidden="true">{{ groupInitial(group.name) }}</div>
                    <h3>{{ group.name }}</h3>
                  </div>
                  <span *ngIf="isPending(group)" class="badge badge-pending">Pending</span>
                </div>
                <p>{{ group.description }}</p>
                <div class="group-meta">
                  <span><strong aria-hidden="true">●</strong> {{ group.memberIds.length }} Members</span>
                  <span><strong aria-hidden="true">◉</strong> {{ group.minimumAge }} Minimum Age</span>
                </div>
                <div *ngIf="isMember(group)" class="member-tools">
                  <div class="channel-links" *ngIf="channelsByGroup()[group.id]?.length; else noChannels">
                    <a *ngFor="let channel of channelsByGroup()[group.id]" [routerLink]="['/chat-room', group.id, channel.id]"># {{ channel.name }}</a>
                  </div>
                  <ng-template #noChannels><small class="muted-line">No chat rooms yet.</small></ng-template>
                  <span class="public-label"><strong aria-hidden="true">◉</strong> Public Group</span>
                  <button type="button" class="btn-secondary" (click)="proposeChannel(group.id)">Propose Channel</button>
                  <a *ngIf="isAdmin(group)" class="admin-link" [routerLink]="['/group-admin', group.id]">Manage Group</a>
                </div>
                <div class="group-actions">
                  <span *ngIf="!isMember(group) && !isPending(group) && !isEligible(group)" class="badge badge-unavailable">Age restricted</span>
                  <button *ngIf="!isMember(group) && !isPending(group) && isEligible(group)" type="button" class="btn-primary" (click)="requestJoin(group.id)">Request to Join</button>
                  <button *ngIf="isMember(group)" type="button" class="btn-primary view-button" (click)="viewGroup(group.id)">View Group <span aria-hidden="true">→</span></button>
                </div>
              </article>
            </div>

            <div *ngIf="filteredGroups().length === 0" class="empty-state">
              <p>No groups found</p>
            </div>

            <section class="request-banner">
              <div class="banner-icon" aria-hidden="true">i</div>
              <div>
                <strong>Need a new community?</strong>
                <p>If you cannot find the right group, request to create a new one.</p>
              </div>
              <button type="button" class="btn-secondary" routerLink="/request-group">Request New Group</button>
            </section>

            <div *ngIf="proposalGroupId() !== null" class="proposal-modal" role="dialog" aria-modal="true" aria-labelledby="proposal-title">
              <div class="proposal-dialog">
                <h2 id="proposal-title">Propose Channel</h2>
                <label for="proposal-name">Channel name</label>
                <input id="proposal-name" [(ngModel)]="proposalName" />
                <label for="proposal-description">Description</label>
                <textarea id="proposal-description" [(ngModel)]="proposalDescription"></textarea>
                <p *ngIf="proposalError()" class="alert alert-error">{{ proposalError() }}</p>
                <div class="proposal-actions">
                  <button type="button" class="btn-secondary" (click)="cancelProposal()">Cancel</button>
                  <button type="button" class="btn-primary" (click)="submitProposal()">Submit</button>
                </div>
              </div>
            </div>
    </app-authenticated-shell>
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

      .request-button { display: inline-flex; align-items: center; gap: 8px; }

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

      .results-summary {
        margin: -8px 0 16px;
        color: var(--grey);
        font-size: 13px;
      }

      .results-summary strong {
        color: var(--dark);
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
        min-height: 210px;
      }

      .group-card-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }

      .group-title { display: flex; align-items: center; gap: 12px; min-width: 0; }
      .group-icon { width: 42px; height: 42px; flex: 0 0 42px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: var(--orange-soft); color: var(--primary-orange); font-size: 16px; font-weight: 700; }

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

      .group-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 12px 0;
        border-top: 1px solid var(--grey-lighter);
        border-bottom: 1px solid var(--grey-lighter);
        color: var(--grey);
        font-size: 12px;
      }

      .group-meta span + span {
        padding-left: 8px;
        border-left: 1px solid var(--grey-lighter);
      }

      .group-actions {
        display: flex;
        gap: 8px;
        margin-top: auto;
      }

      .view-button { width: 100%; justify-content: space-between; }
      .public-label { color: var(--grey); font-size: 12px; }
      .muted-line { padding: 4px 0; }

      .request-banner { display: flex; align-items: center; gap: 14px; margin-top: 24px; padding: 18px; border: 1px solid #C7D8FF; border-radius: var(--radius-lg); background: #F5F8FF; color: #214D9B; }
      .request-banner > div:nth-child(2) { flex: 1; }
      .request-banner strong { display: block; margin-bottom: 3px; }
      .request-banner p { margin: 0; color: #526B9E; font-size: 13px; }
      .banner-icon { width: 32px; height: 32px; flex: 0 0 32px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: #3B6DDB; color: #fff; font-weight: 700; }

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

      .proposal-modal {
        position: fixed;
        inset: 0;
        z-index: 200;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: rgba(23, 32, 42, 0.35);
      }

      .proposal-dialog {
        width: min(100%, 440px);
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 24px;
        background: var(--bg-white);
        border-radius: var(--radius-lg);
        box-shadow: 0 16px 40px rgba(23, 32, 42, 0.2);
      }

      .proposal-dialog h2 {
        margin: 0 0 8px;
      }

      .proposal-dialog input,
      .proposal-dialog textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        font: inherit;
      }

      .proposal-dialog textarea {
        min-height: 90px;
        resize: vertical;
      }

      .proposal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 8px;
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

        .request-banner { align-items: flex-start; flex-wrap: wrap; }
        .request-banner button { width: 100%; }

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
  myGroups = signal<Group[]>([]);
  availableGroups = signal<Group[]>([]);
  message = signal('');
  currentUserId: number | null = null;
  currentUserAge: number | null = null;
  channelsByGroup = signal<Record<number, Channel[]>>({});
  pendingGroupIds = signal(new Set<number>());
  searchTerm = signal('');
  proposalGroupId = signal<number | null>(null);
  proposalError = signal('');
  proposalName = '';
  proposalDescription = '';

  constructor(
    private readonly api: ApiService
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number; age?: number }) : null;
    this.currentUserId = currentUser?.id ?? null;
    this.currentUserAge = currentUser?.age ?? null;

    if (!currentUser) {
      this.message.set('Unable to identify the current user.');
      return;
    }

    this.api.getGroups().subscribe({
      next: (groups) => {
        this.myGroups.set(groups.filter((group) => group.memberIds.includes(currentUser.id)));
        this.availableGroups.set(groups.filter((group) => !group.memberIds.includes(currentUser.id)));
        this.myGroups().forEach((group) => this.api.getChannels(group.id, currentUser.id).subscribe({ next: (channels) => this.channelsByGroup.update((current) => ({ ...current, [group.id]: channels })) }));
        this.api.getUserRequests(currentUser.id).subscribe({ next: (requests) => this.pendingGroupIds.set(new Set(requests.filter((request) => request.type === 'joinGroup' && request.status === 'pending' && request.groupId).map((request) => request.groupId as number))) });
      },
      error: () => {
        this.message.set('Failed to load groups.');
      },
    });
  }

  isMember(group: Group): boolean { return this.currentUserId !== null && group.memberIds.includes(this.currentUserId); }
  isAdmin(group: Group): boolean { return this.currentUserId !== null && (group.adminIds || []).includes(this.currentUserId); }
  groupInitial(name: string): string { return name.trim().charAt(0).toUpperCase() || 'G'; }
  isPending(group: Group): boolean { return this.pendingGroupIds().has(group.id); }
  isEligible(group: Group): boolean { return this.currentUserAge === null || this.currentUserAge >= Number(group.minimumAge || 0); }
  filteredGroups = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const groups = this.myGroups().concat(this.availableGroups());
    return term ? groups.filter((group) => `${group.name} ${group.description}`.toLowerCase().includes(term)) : groups;
  });

  requestJoin(groupId: number): void {
    if (!this.currentUserId) return;
    this.api.createJoinRequest(groupId, this.currentUserId).subscribe({
      next: () => { this.pendingGroupIds.update((ids) => new Set(ids).add(groupId)); this.message.set('Join request submitted. It is pending admin review.'); },
      error: (error) => { this.message.set(error?.error?.message || 'Join request failed.'); },
    });
  }

  joinChannel(groupId: number, channelId: number): void {
    if (!this.currentUserId) return;
    this.api.joinChannel(groupId, channelId, this.currentUserId).subscribe({
      next: (channel) => { this.channelsByGroup.update((channels) => ({ ...channels, [groupId]: (channels[groupId] || []).map((item) => item.id === channel.id ? channel : item) })); this.message.set('Joined channel.'); },
      error: (error) => { this.message.set(error?.error?.message || 'Channel join failed.'); },
    });
  }

  proposeChannel(groupId: number): void {
    this.proposalGroupId.set(groupId);
    this.proposalName = '';
    this.proposalDescription = '';
    this.proposalError.set('');
  }

  cancelProposal(): void {
    this.proposalGroupId.set(null);
  }

  submitProposal(): void {
    const storedUser = localStorage.getItem('currentUser');
    const user = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;
    const groupId = this.proposalGroupId();
    const name = this.proposalName.trim();
    if (!user || groupId === null) return;
    if (!name) {
      this.proposalError.set('Channel name is required.');
      return;
    }
    this.api.requestChannel(groupId, user.id, { name, description: this.proposalDescription.trim() }).subscribe({
      next: () => { this.message.set('Channel request submitted.'); this.cancelProposal(); },
      error: (error) => { this.message.set(error?.error?.message || 'Failed to submit channel request.'); },
    });
  }

  viewGroup(groupId: number): void {
    const channel = (this.channelsByGroup()[groupId] || [])[0];
    if (!channel) {
      this.message.set('This group has no chat rooms yet.');
      return;
    }
    window.location.href = `/chat-room/${groupId}/${channel.id}`;
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    window.location.href = '/login';
  }
}
