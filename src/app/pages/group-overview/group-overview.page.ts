import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Group } from '../../models/group';
import { Channel } from '../../models/channel';
import { AppRequest } from '../../models/request';
import { ApiService } from '../../services/api.service';
import { AuthenticatedShellComponent } from '../../authenticated-shell.component';

type GroupOverview = Group & {
  channels: Channel[];
  isGroupAdmin: boolean;
  members?: Array<{ id: number; firstName: string; lastName: string; isGroupAdmin: boolean }>;
};

@Component({
  selector: 'app-group-overview-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
      <a routerLink="/groups" class="back-link">Back to Groups</a>

      <p *ngIf="message()" class="alert alert-error">{{ message() }}</p>

      <section *ngIf="pendingReports().length" class="pending-reports">
        <h2>Your Pending Reports</h2>
        <p *ngFor="let report of pendingReports()">Report for user {{ report.targetUserId }} is pending admin review: {{ report.reason }}</p>
      </section>

      <div *ngIf="group() as g" class="overview-card card" [style.borderTopColor]="g.themeColor || 'var(--primary-orange)'">
        <div class="overview-header">
          <div class="group-icon" [style.backgroundColor]="g.themeColor || 'var(--primary-orange)'">{{ groupInitial(g.name) }}</div>
          <div>
            <h1>{{ g.name }}</h1>
            <p>{{ g.description }}</p>
          </div>
        </div>

        <div class="overview-meta">
          <span>{{ g.memberIds.length }} Members</span>
          <span>{{ g.minimumAge }} Minimum Age</span>
          <span class="badge" [class.badge-admin]="g.isGroupAdmin">{{ g.isGroupAdmin ? 'Group Admin' : 'Member' }}</span>
        </div>

        <div class="overview-actions">
          <a *ngIf="g.isGroupAdmin" class="btn-secondary" [routerLink]="['/group-admin', g.id]">Manage Group</a>
          <button *ngIf="g.isGroupAdmin" type="button" class="btn-primary" (click)="openChannelModal()">Create Channel</button>
          <button *ngIf="!g.isGroupAdmin" type="button" class="btn-secondary" (click)="openChannelModal()">Propose Channel</button>
        </div>

        <section class="channels-section">
          <h2>Channels</h2>
          <p *ngIf="g.channels.length === 0" class="muted-line">No channels yet.</p>
          <div *ngFor="let channel of g.channels" class="channel-row">
            <span>{{ channel.name }}</span>
            <a class="btn-secondary" [routerLink]="['/chat-room', g.id, channel.id]">Open</a>
          </div>
        </section>

        <section class="members-section" *ngIf="g.members?.length">
          <h2>Members</h2>
          <div *ngFor="let member of g.members" class="member-row">
            <span>{{ member.firstName }} {{ member.lastName }} <strong *ngIf="member.isGroupAdmin">- Admin</strong></span>
            <div *ngIf="!member.isGroupAdmin && member.id !== currentUserId" class="member-actions">
              <button type="button" class="btn-secondary" (click)="openReportDialog(member.id)">Report</button>
              <button *ngIf="!g.isGroupAdmin" type="button" class="btn-danger" (click)="openBanDialog(member.id)">Request Ban</button>
            </div>
          </div>
        </section>
      </div>

      <div *ngIf="reportDialogOpen()" class="proposal-modal" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
        <div class="proposal-dialog">
          <h2 id="report-dialog-title">Report Group Member</h2>
          <label for="report-reason">Reason</label>
          <textarea id="report-reason" [(ngModel)]="reportReason" maxlength="500"></textarea>
          <p *ngIf="reportError()" class="alert alert-error">{{ reportError() }}</p>
          <div class="proposal-actions">
            <button type="button" class="btn-secondary" (click)="cancelReportDialog()">Cancel</button>
            <button type="button" class="btn-primary" (click)="submitReport()">Submit Report</button>
          </div>
        </div>
      </div>

      <div *ngIf="banDialogOpen()" class="proposal-modal" role="dialog" aria-modal="true" aria-labelledby="ban-dialog-title">
        <div class="proposal-dialog">
          <h2 id="ban-dialog-title">Request Group Ban</h2>
          <label for="ban-reason">Reason</label>
          <textarea id="ban-reason" [(ngModel)]="banReason" maxlength="500"></textarea>
          <p *ngIf="banError()" class="alert alert-error">{{ banError() }}</p>
          <div class="proposal-actions">
            <button type="button" class="btn-secondary" (click)="cancelBanDialog()">Cancel</button>
            <button type="button" class="btn-primary" (click)="submitBanRequest()">Submit Ban Request</button>
          </div>
        </div>
      </div>

      <div *ngIf="channelModalOpen()" class="proposal-modal" role="dialog" aria-modal="true" aria-labelledby="channel-modal-title">
        <div class="proposal-dialog">
          <h2 id="channel-modal-title">{{ group()?.isGroupAdmin ? 'Create Channel' : 'Propose Channel' }}</h2>
          <label for="channel-name">Channel name</label>
          <input id="channel-name" [(ngModel)]="proposalName" maxlength="80" />
          <label for="channel-description">Description</label>
          <textarea id="channel-description" [(ngModel)]="proposalDescription" maxlength="500"></textarea>
          <p *ngIf="proposalError()" class="alert alert-error">{{ proposalError() }}</p>
          <div class="proposal-actions">
            <button type="button" class="btn-secondary" (click)="cancelChannelModal()">Cancel</button>
            <button type="button" class="btn-primary" (click)="submitChannel()">{{ group()?.isGroupAdmin ? 'Create' : 'Propose' }}</button>
          </div>
        </div>
      </div>
    </app-authenticated-shell>
  `,
  styles: [
    `
      .back-link { display: inline-block; margin-bottom: 16px; color: var(--primary-orange); text-decoration: none; font-size: 13px; }
      .overview-card { padding: 20px; border: 1px solid var(--grey-lighter); border-top: 4px solid var(--primary-orange); border-radius: var(--radius-lg); background: var(--bg-white); }
      .overview-header { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; }
      .overview-header h1 { margin: 0 0 4px; font-size: 22px; }
      .overview-header p { margin: 0; color: var(--grey); font-size: 13px; }
      .group-icon { width: 52px; height: 52px; flex: 0 0 52px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; color: #fff; font-size: 20px; font-weight: 700; }
      .overview-meta { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; margin-bottom: 16px; font-size: 13px; color: var(--grey); }
      .badge { padding: 4px 10px; border-radius: 12px; background: var(--bg-light); color: var(--grey); font-size: 12px; font-weight: 600; }
      .badge-admin { background: var(--orange-soft); color: var(--primary-orange); }
      .overview-actions { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 20px; }
      .channels-section h2 { margin: 0 0 10px; font-size: 16px; }
      .channel-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--grey-lighter); }
      .members-section { margin-top: 20px; }
      .members-section h2 { margin: 0 0 10px; font-size: 16px; }
      .pending-reports { margin: 0 0 16px; padding: 12px 16px; border-left: 3px solid var(--primary-orange); background: var(--bg-white); }
      .pending-reports h2 { margin: 0 0 6px; font-size: 15px; }
      .pending-reports p { margin: 4px 0; font-size: 13px; }
      .member-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--grey-lighter); }
      .member-actions { display: flex; gap: 8px; flex-wrap: wrap; }
      .muted-line { color: var(--grey); font-size: 13px; }
      .proposal-modal { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; z-index: 50; }
      .proposal-dialog { width: min(420px, 92vw); background: var(--bg-white); border-radius: var(--radius-lg); padding: 20px; display: flex; flex-direction: column; gap: 10px; }
      .proposal-dialog label { font-size: 13px; font-weight: 600; }
      .proposal-dialog input, .proposal-dialog textarea { width: 100%; padding: 9px 11px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-md); }
      .proposal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
    `,
  ],
})
export class GroupOverviewPage implements OnInit {
  groupId = 0;
  currentUserId: number | null = null;
  group = signal<GroupOverview | null>(null);
  pendingReports = signal<AppRequest[]>([]);
  message = signal('');
  channelModalOpen = signal(false);
  reportDialogOpen = signal(false);
  banDialogOpen = signal(false);
  proposalName = '';
  proposalDescription = '';
  proposalError = signal('');
  reportReason = '';
  reportError = signal('');
  reportTargetUserId: number | null = null;
  banReason = '';
  banError = signal('');
  banTargetUserId: number | null = null;

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const groupId = Number(this.route.snapshot.paramMap.get('groupId'));
    this.groupId = Number.isInteger(groupId) ? groupId : 0;

    const storedUser = localStorage.getItem('currentUser');
    this.currentUserId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : null;

    if (!this.currentUserId) {
      this.message.set('Unable to identify the current user.');
      return;
    }

    this.load();
    this.loadPendingReports();
  }

  load(): void {
    if (!this.currentUserId) return;
    this.api.getGroupDetails(this.groupId, this.currentUserId).subscribe({
      next: (details) => {
        this.group.set(details as GroupOverview);
      },
      error: (error) => {
        this.message.set(error?.error?.message || 'Failed to load group.');
      },
    });
  }

  loadPendingReports(): void {
    if (!this.currentUserId) return;
    this.api.getUserRequests(this.currentUserId).subscribe({
      next: (requests) => this.pendingReports.set(requests.filter((request) =>
        request.type === 'userReport' && request.groupId === this.groupId && request.status === 'pending',
      )),
    });
  }

  groupInitial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || 'G';
  }

  openChannelModal(): void {
    this.proposalName = '';
    this.proposalDescription = '';
    this.proposalError.set('');
    this.channelModalOpen.set(true);
  }

  cancelChannelModal(): void {
    this.channelModalOpen.set(false);
  }

  openReportDialog(userId: number): void {
    this.reportTargetUserId = userId;
    this.reportReason = '';
    this.reportError.set('');
    this.reportDialogOpen.set(true);
  }

  cancelReportDialog(): void {
    this.reportTargetUserId = null;
    this.reportDialogOpen.set(false);
    this.reportError.set('');
  }

  submitReport(): void {
    if (!this.currentUserId || !this.groupId || this.reportTargetUserId === null) {
      this.reportError.set('Unable to submit a report.');
      return;
    }
    const reason = this.reportReason.trim();
    if (!reason || reason.length > 500) {
      this.reportError.set('Enter a reason between 1 and 500 characters.');
      return;
    }
    this.api.reportUser(this.groupId, this.reportTargetUserId, this.currentUserId, reason).subscribe({
      next: () => { this.cancelReportDialog(); this.load(); this.loadPendingReports(); this.message.set('Report submitted for Group Admin review.'); },
      error: (error) => { this.reportError.set(error?.error?.message || 'Failed to submit report.'); },
    });
  }

  openBanDialog(userId: number): void {
    this.banTargetUserId = userId;
    this.banReason = '';
    this.banError.set('');
    this.banDialogOpen.set(true);
  }

  cancelBanDialog(): void {
    this.banTargetUserId = null;
    this.banDialogOpen.set(false);
    this.banError.set('');
  }

  submitBanRequest(): void {
    if (!this.currentUserId || !this.groupId || this.banTargetUserId === null) {
      this.banError.set('Unable to submit a ban request.');
      return;
    }
    const reason = this.banReason.trim();
    if (!reason || reason.length > 500) {
      this.banError.set('Enter a reason between 1 and 500 characters.');
      return;
    }
    this.api.banGroupMember(this.groupId, this.banTargetUserId, this.currentUserId, reason).subscribe({
      next: () => { this.cancelBanDialog(); this.message.set('Ban request submitted for review.'); },
      error: (error) => { this.banError.set(error?.error?.message || 'Failed to submit ban request.'); },
    });
  }

  submitChannel(): void {
    const currentGroup = this.group();
    if (!this.currentUserId || !currentGroup) return;
    const name = this.proposalName.trim();
    const description = this.proposalDescription.trim();
    if (!name || !description) {
      this.proposalError.set('Channel name and description are required.');
      return;
    }

    if (currentGroup.isGroupAdmin) {
      this.api.createChannelDirect(this.groupId, this.currentUserId, { name, description }).subscribe({
        next: () => { this.channelModalOpen.set(false); this.load(); },
        error: (error) => { this.proposalError.set(error?.error?.message || 'Failed to create channel.'); },
      });
    } else {
      this.api.requestChannel(this.groupId, this.currentUserId, { name, description }).subscribe({
        next: () => { this.channelModalOpen.set(false); this.message.set('Channel request submitted.'); },
        error: (error) => { this.proposalError.set(error?.error?.message || 'Failed to submit channel request.'); },
      });
    }
  }
}
