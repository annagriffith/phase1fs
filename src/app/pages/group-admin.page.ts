import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Channel } from '../models/channel';
import { Group } from '../models/group';
import { User } from '../models/user';
import { ApiService } from '../services/api.service';
import { AuthenticatedShellComponent } from '../authenticated-shell.component';

interface GroupMember extends User {
  isGroupAdmin: boolean;
}

type GroupDetails = Group & { members: User[]; channels?: Channel[]; bannedUsers?: User[] };

@Component({
  selector: 'app-group-admin-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
    <main class="page">
      <h1>Group Administration</h1>
      <a routerLink="/dashboard">Back to Dashboard</a>

      <p *ngIf="feedback()" class="feedback">{{ feedback() }}</p>

      <div *ngIf="reasonDialog()" class="reason-modal" role="dialog" aria-modal="true" aria-labelledby="reason-title">
        <div class="reason-dialog">
          <h2 id="reason-title">{{ reasonDialog()!.title }}</h2>
          <textarea [(ngModel)]="reasonValue" placeholder="Enter a reason"></textarea>
          <p *ngIf="reasonError" class="feedback">{{ reasonError }}</p>
          <div class="member-actions">
            <button type="button" (click)="closeReasonDialog()">Cancel</button>
            <button type="button" (click)="submitReason()">Submit</button>
          </div>
        </div>
      </div>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Group Settings</summary>
        <h2>{{ group!.name }}</h2>

        <div class="form-row">
          <label>Group Name</label>
          <input [(ngModel)]="group!.name" />
        </div>

        <div class="form-row">
          <label>Description</label>
          <textarea [(ngModel)]="group!.description" maxlength="500"></textarea>
        </div>

        <div class="form-row">
          <label>Theme Colour</label>
          <div class="colour-input">
            <input type="color" [(ngModel)]="group!.themeColor" />
            <span class="colour-value">{{ group!.themeColor }}</span>
          </div>
        </div>

        <div class="form-row">
          <label>Minimum Age</label>
          <input type="number" [(ngModel)]="group!.minimumAge" min="1" max="120" />
        </div>

        <button (click)="saveGroup()">Save Group Details</button>
        <button class="danger-button" type="button" (click)="requestGroupDeletion()">Request Group Deletion</button>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()" open>
        <summary>Members</summary>
        <p class="section-note">Users join this group through a join request and admin review.</p>
        <div *ngFor="let member of members()" class="member-row">
          <span>
            {{ member.firstName }} {{ member.lastName }} (ID: {{ member.id }})
            <strong *ngIf="member.isGroupAdmin">- Admin</strong>
          </span>

          <div class="member-actions">
            <button
              *ngIf="!member.isGroupAdmin"
              class="action-primary"
              (click)="promote(member.id)"
            >
              Promote to Admin
            </button>
            <button
              *ngIf="member.isGroupAdmin"
              class="action-secondary"
              (click)="demote(member.id)"
            >
              Demote Admin
            </button>
            <button *ngIf="!member.isGroupAdmin" class="action-secondary" (click)="removeMember(member.id)">Remove from Group</button>
            <button *ngIf="!member.isGroupAdmin" class="action-secondary" (click)="reportMember(member.id)">Report User</button>
            <button *ngIf="!member.isGroupAdmin" class="action-danger" (click)="banMember(member.id)">Ban from Group</button>
            <button *ngIf="!member.isGroupAdmin" class="action-danger" (click)="requestAccountDeletion(member.id)">Request Account Deletion</button>
          </div>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Join Requests<span *ngIf="joinRequests().length" class="count-badge">{{ joinRequests().length }}</span></summary>
        <p *ngIf="joinRequests().length === 0">No pending join requests.</p>
        <div *ngFor="let request of joinRequests()" class="request-row">
          <span>User {{ request.requesterId }} requested to join.</span>
          <button type="button" class="action-primary" (click)="approveJoin(request.id)">Approve</button>
          <button type="button" class="action-secondary" (click)="rejectJoin(request.id)">Reject</button>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Pending Reports<span *ngIf="reportRequests().length" class="count-badge">{{ reportRequests().length }}</span></summary>
        <p *ngIf="reportRequests().length === 0">No pending reports.</p>
        <div *ngFor="let report of reportRequests()" class="request-row">
          <span>Report on {{ memberName(report.targetUserId || 0) }} by {{ memberName(report.requesterId) }}<small class="requester-detail">{{ report.reason }}</small></span>
          <button type="button" class="action-primary" (click)="approveReport(report.id)">Approve</button>
          <button type="button" class="action-secondary" (click)="rejectReport(report.id)">Reject</button>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Pending Ban Requests<span *ngIf="banRequests().length" class="count-badge">{{ banRequests().length }}</span></summary>
        <p *ngIf="banRequests().length === 0">No pending ban requests.</p>
        <div *ngFor="let request of banRequests()" class="request-row">
          <span>Report on {{ memberName(request.targetUserId || 0) }} by {{ memberName(request.requesterId) }}<small class="requester-detail">{{ request.reason }}</small></span>
          <button type="button" class="action-primary" (click)="approveBan(request.id)">Approve Ban</button>
          <button type="button" class="action-secondary" (click)="rejectBan(request.id)">Reject</button>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Bans</summary>
        <p *ngIf="bannedUsers().length === 0">No users are banned from this group.</p>
        <div *ngFor="let user of bannedUsers()" class="member-row">
          <span>{{ user.firstName }} {{ user.lastName }} - banned from this group</span>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Channels</summary>
        <div class="channel-form">
          <input [(ngModel)]="newChannelName" maxlength="80" placeholder="New channel name" aria-label="New channel name" />
          <input [(ngModel)]="newChannelDescription" maxlength="500" placeholder="Description" aria-label="New channel description" />
          <button type="button" class="action-primary" (click)="createChannel()">Create Channel</button>
        </div>
        <p *ngIf="channels().length === 0">No channels created yet.</p>
        <article *ngFor="let channel of channels()" class="channel-row">
          <div class="channel-fields">
            <input [(ngModel)]="channel.name" maxlength="80" aria-label="Channel name" />
            <input [(ngModel)]="channel.description" maxlength="500" aria-label="Channel description" />
            <small>Assigned members: {{ channel.memberIds.length }}</small>
          </div>
          <div class="member-actions">
            <a class="action-secondary" [routerLink]="['/chat-room', group!.id, channel.id]">Open</a>
            <button type="button" class="action-secondary" (click)="saveChannel(channel)">Save</button>
            <button type="button" class="action-danger" (click)="deleteChannel(channel)">Delete</button>
          </div>
        </article>
        <div *ngFor="let channel of channels()" class="assignment-row">
          <strong>{{ channel.name }}</strong>
          <select #memberSelect [value]="''">
            <option value="">Assign group member...</option>
            <option *ngFor="let member of members()" [value]="member.id">{{ member.firstName }} {{ member.lastName }}</option>
          </select>
          <button type="button" class="action-secondary" (click)="assignMember(channel, memberSelect.value)">Assign</button>
          <span *ngFor="let memberId of channel.memberIds" class="assigned-member">
            {{ memberName(memberId) }} <button type="button" (click)="removeChannelMember(channel, memberId)" aria-label="Remove member">x</button>
          </span>
        </div>
      </details>

      <details class="card admin-section" *ngIf="groupLoaded()">
        <summary>Pending Channel Proposals<span *ngIf="channelRequests().length" class="count-badge">{{ channelRequests().length }}</span></summary>
        <p *ngIf="channelRequests().length === 0">No pending channel proposals.</p>
        <div *ngFor="let request of channelRequests()" class="request-row">
          <span><strong>{{ request.proposedName }}</strong> - {{ request.description }}<small class="requester-detail">Requested by {{ request.requesterName || ('User #' + request.requesterId) }}<span *ngIf="request.requesterEmail"> ({{ request.requesterEmail }})</span></small></span>
          <button type="button" class="action-primary" (click)="approveChannel(request.id)">Approve</button>
          <button type="button" class="action-secondary" (click)="rejectChannel(request.id)">Reject</button>
        </div>
      </details>
    </main>
    </app-authenticated-shell>
  `,
  styles: [
    `
      .page { min-height:100vh; max-width:1080px; margin:0 auto; padding:2.5rem 4%; color:#17202a; background:#f4f7f9; }
      h1 { margin:0 0 .35rem; font-size:2rem; }
      .page > a { display:inline-block; margin-bottom:1.25rem; color:#2563eb; font-size:.85rem; }
      .admin-section { overflow:hidden; }
      .admin-section summary { cursor:pointer; padding-bottom:1rem; color:#17202a; font-size:1.1rem; font-weight:700; list-style:none; display:flex; align-items:center; gap:8px; }
      .admin-section summary::-webkit-details-marker { display:none; }
      .admin-section summary::before { content:''; width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:6px solid #2563eb; transition:transform 120ms ease; }
      .admin-section[open] summary::before { transform:rotate(180deg); }
      .count-badge { display:inline-flex; align-items:center; justify-content:center; min-width:20px; height:20px; padding:0 6px; border-radius:10px; background:#2563eb; color:#fff; font-size:.75rem; font-weight:700; }
      .admin-section[open] summary { margin-bottom:1rem; border-bottom:1px solid #ececec; }
      .card {
        border: 1px solid #dfe5ea;
        border-radius: 12px;
        padding: 1.25rem;
        margin-top: 1rem;
        background:#ffffff;
        box-shadow:0 8px 22px rgba(23,32,42,.05);
      }
      .form-row {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin: 0.75rem 0;
      }
      .colour-input {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .colour-input input[type="color"] {
        width: 40px;
        height: 32px;
        padding: 0;
        border: 0;
        cursor: pointer;
      }
      .colour-value {
        font-size: 12px;
        color: var(--grey);
      }
      .member-row {
        border-top: 1px solid #ececec;
        padding-top: 0.75rem;
        margin-top: 0.75rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .member-actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .action-primary, .action-secondary, .action-danger {
        border: none;
        border-radius: 8px;
        padding: .5rem .85rem;
        font-size: .85rem;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
      }
      .action-primary { background: #2563eb; color: #fff; }
      .action-primary:hover { background: #1d4ed8; }
      .action-secondary { background: #eef1f4; color: #17202a; }
      .action-secondary:hover { background: #e2e6ea; }
      .action-danger { background: #fdecec; color: #b91c1c; }
      .action-danger:hover { background: #f8d4d4; }
      .channel-form {
        display: flex;
        gap: 0.6rem;
        margin-bottom: 1rem;
      }
      .channel-form input {
        flex: 1;
        min-width: 0;
        padding: 0.55rem;
        border: 1px solid #d4dce4;
        border-radius: 8px;
      }
      .feedback {
        margin-top: 1rem;
        padding:.7rem 1rem;
        border-radius:8px;
        background:#eaf1ff;
        color:#214d9b;
      }
      .channel-form, .channel-row, .assignment-row, .request-row {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin-top: 0.8rem;
      }
      .channel-form input, .channel-fields input, .assignment-row select {
        min-width: 0;
        flex: 1;
        padding: 0.55rem;
        border:1px solid #d4dce4;
        border-radius:8px;
      }
      .channel-row {
        justify-content: space-between;
        border-top: 1px solid #ececec;
        padding-top: 0.8rem;
      }
      .channel-fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.4rem;
        flex: 1;
      }
      .channel-fields small { grid-column: 1 / -1; }
      .assigned-member { font-size: 0.8rem; }
      .assigned-member button { padding: 0.1rem 0.3rem; }
      .reason-modal { position:fixed; inset:0; z-index:300; display:flex; align-items:center; justify-content:center; padding:1rem; background:rgba(23,32,42,.35); }
      .reason-dialog { width:min(100%, 440px); display:flex; flex-direction:column; gap:.75rem; padding:1.25rem; background:#fff; border-radius:8px; box-shadow:0 16px 40px rgba(23,32,42,.2); }
      .reason-dialog h2 { margin:0; font-size:1.2rem; }
      .reason-dialog textarea { min-height:110px; resize:vertical; padding:.65rem; border:1px solid #d4dce4; border-radius:8px; font:inherit; }
      .request-row { border-top: 1px solid #ececec; padding-top: 0.7rem; flex-wrap: wrap; }
      .danger-button { background:#fff0ee; color:#a4261c; border:1px solid #f1c5c0; }
      .danger-button:hover { background:#ffe4e1; }
      @media (max-width: 700px) {
        .channel-form, .channel-row, .assignment-row { align-items: stretch; flex-direction: column; }
        .channel-fields { grid-template-columns: 1fr; width: 100%; }
      }
    `,
  ],
})
export class GroupAdminPage implements OnInit {
  requesterId: number | null = null;
  groupId: number = 0;
  group: Group | null = null;
  groupLoaded = signal(false);
  members = signal<GroupMember[]>([]);
  joinRequests = signal<import('../models/request').AppRequest[]>([]);
  bannedUsers = signal<User[]>([]);
  channels = signal<Channel[]>([]);
  channelRequests = signal<import('../models/request').AppRequest[]>([]);
  reportRequests = signal<import('../models/request').AppRequest[]>([]);
  banRequests = signal<import('../models/request').AppRequest[]>([]);
  feedback = signal('');
  reasonDialog = signal<{ title: string; action: (reason: string) => void } | null>(null);
  reasonValue = '';
  reasonError = '';
  newChannelName = '';
  newChannelDescription = '';

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const groupId = Number(this.route.snapshot.paramMap.get('groupId'));
    this.groupId = Number.isInteger(groupId) ? groupId : 0;

    const storedUser = localStorage.getItem('currentUser');
    this.requesterId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : null;
    this.loadGroup();
  }

  removeMember(userId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.removeGroupMember(this.group.id, userId, this.requesterId).subscribe({ next: () => this.loadGroup(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to remove member.'); } });
  }

  banMember(userId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for requesting this ban', (reason) => this.api.banGroupMember(this.group!.id, userId, this.requesterId!, reason).subscribe({
      next: () => { this.feedback.set('Ban request submitted for review.'); this.loadModerationRequests(); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to submit ban request.'); },
    }));
  }

  requestAccountDeletion(userId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for requesting account deletion', (reason) => this.api.requestUserDeletion(this.group!.id, userId, this.requesterId!, reason).subscribe({
      next: () => { this.feedback.set('Account deletion request sent to the Super Admin.'); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to request account deletion.'); },
    }));
  }

  createChannel(): void {
    if (!this.requesterId || !this.group) return;
    const name = this.newChannelName.trim();
    const description = this.newChannelDescription.trim();
    if (!name || !description) { this.feedback.set('Channel name and description are required.'); return; }
    this.api.createChannelDirect(this.group.id, this.requesterId, { name, description }).subscribe({
      next: () => { this.feedback.set('Channel created.'); this.newChannelName = ''; this.newChannelDescription = ''; this.loadGroup(); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to create channel.'); },
    });
  }

  loadGroup(): void {
    if (!this.requesterId || !this.groupId) {
      return;
    }

    this.api.getGroupDetails(this.groupId, this.requesterId).subscribe({
      next: (group) => {
        this.group = {
          id: group.id,
          name: group.name,
          description: group.description,
          minimumAge: group.minimumAge,
          themeColor: group.themeColor,
                memberIds: group.memberIds,
                adminIds: group.adminIds,
                channelIds: group.channelIds || [],
          bannedUserIds: group.bannedUserIds,
        };
        this.groupLoaded.set(true);
        this.members.set(group.members as GroupMember[]);
        this.channels.set(group.channels || []);
        this.bannedUsers.set(group.bannedUsers || []);
        this.api.getJoinRequests(this.group.id, this.requesterId || 0).subscribe({ next: (requests) => { this.joinRequests.set(requests); } });
        this.loadModerationRequests();
        this.feedback.set('');
      },
      error: (error) => {
        this.group = null;
        this.groupLoaded.set(false);
        this.members.set([]);
        this.feedback.set(error?.error?.message || 'Failed to load group.');
      },
    });
  }

  saveGroup(): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    const name = this.group.name.trim();
    const description = this.group.description.trim();
    const minimumAge = Number(this.group.minimumAge);
    if (!name || !description || !Number.isInteger(minimumAge) || minimumAge < 1 || minimumAge > 120 || !/^#[0-9a-f]{6}$/i.test(this.group.themeColor)) {
      this.feedback.set('Enter a valid group name, description, theme colour and age between 1 and 120.');
      return;
    }

    this.api
      .updateGroup(this.group.id, this.requesterId, {
        name,
        description,
        themeColor: this.group.themeColor,
        minimumAge,
      })
      .subscribe({
        next: (response) => {
          const removed = response.removedMemberIds?.length
            ? ` Removed members due to age rule: ${response.removedMemberIds.join(', ')}.`
            : '';
          this.feedback.set(`${response.message}${removed}`);
          this.loadGroup();
        },
        error: (error) => {
          this.feedback.set(error?.error?.message || 'Failed to update group.');
        },
      });
  }

  promote(userId: number): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    this.api.promoteAdmin(this.group.id, userId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback.set(response.message);
        this.loadGroup();
      },
      error: (error) => {
        this.feedback.set(error?.error?.message || 'Promote failed.');
      },
    });
  }

  demote(userId: number): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    this.api.demoteAdmin(this.group.id, userId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback.set(response.message);
        this.loadGroup();
      },
      error: (error) => {
        this.feedback.set(error?.error?.message || 'Demote failed.');
      },
    });
  }

  // Member reports are scoped to this group and reviewed by its Group Admins.
  reportMember(userId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for reporting this user to the Super Admin', (reason) => this.api.reportUser(this.group!.id, userId, this.requesterId!, reason).subscribe({
      next: () => { this.feedback.set('Report submitted for Group Admin review.'); this.loadModerationRequests(); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to submit report.'); },
    }));
  }

  approveJoin(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.approveJoinRequest(this.group.id, requestId, this.requesterId).subscribe({ next: () => this.loadGroup(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to approve join request.'); } });
  }

  rejectJoin(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for rejection', (reason) => this.api.rejectJoinRequest(this.group!.id, requestId, this.requesterId!, reason).subscribe({ next: () => this.loadGroup(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to reject join request.'); } }));
  }

  requestGroupDeletion(): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for requesting group deletion', (message) => this.api.requestGroupDeletion(this.group!.id, this.requesterId!, message).subscribe({
      next: () => { this.feedback.set('Group deletion request sent to the Super Admin.'); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to request group deletion.'); },
    }));
  }


  loadModerationRequests(): void {
    if (!this.requesterId || !this.group) return;
    this.api.getChannelRequests(this.group.id, this.requesterId).subscribe({ next: (requests) => { this.channelRequests.set(requests); } });
    this.api.getGroupReports(this.group.id, this.requesterId).subscribe({ next: (requests) => { this.reportRequests.set(requests); } });
    this.api.getBanRequests(this.group.id, this.requesterId).subscribe({ next: (requests) => { this.banRequests.set(requests); } });
  }

  approveReport(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.approveGroupReport(this.group.id, requestId, this.requesterId).subscribe({ next: () => this.loadModerationRequests(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to approve report.'); } });
  }

  rejectReport(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for rejection', (reason) => this.api.rejectGroupReport(this.group!.id, requestId, this.requesterId!, reason).subscribe({ next: () => this.loadModerationRequests(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to reject report.'); } }));
  }

  approveBan(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.approveBanRequest(this.group.id, requestId, this.requesterId).subscribe({ next: () => this.loadGroup(), error: (error) => { this.feedback.set(error?.status === 403 ? 'This ban request must be reviewed by another Group Admin.' : (error?.error?.message || 'Failed to approve ban.')); } });
  }

  rejectBan(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for rejection', (reason) => this.api.rejectBanRequest(this.group!.id, requestId, this.requesterId!, reason).subscribe({ next: () => this.loadModerationRequests(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to reject ban request.'); } }));
  }

  approveChannel(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.approveChannelRequest(this.group.id, requestId, this.requesterId).subscribe({ next: () => this.loadGroup(), error: (error) => { this.feedback.set(error?.status === 403 ? 'This channel proposal must be reviewed by another Group Admin.' : (error?.error?.message || 'Failed to approve channel.')); } });
  }

  rejectChannel(requestId: number): void {
    if (!this.requesterId || !this.group) return;
    this.openReasonDialog('Reason for rejection', (reason) => this.api.rejectChannelRequest(this.group!.id, requestId, this.requesterId!, reason).subscribe({ next: () => this.loadModerationRequests(), error: (error) => { this.feedback.set(error?.error?.message || 'Failed to reject channel.'); } }));
  }

  saveChannel(channel: Channel): void {
    if (!this.requesterId || !this.group) return;
    this.api.updateChannel(this.group.id, channel.id, this.requesterId, {
      name: channel.name,
      description: channel.description,
    }).subscribe({
      next: (updated) => { this.channels.update((channels) => channels.map((item) => item.id === channel.id ? updated : item)); this.feedback.set('Channel updated.'); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to update channel.'); },
    });
  }

  deleteChannel(channel: Channel): void {
    if (!this.requesterId || !this.group) return;
    this.api.deleteChannel(this.group.id, channel.id, this.requesterId).subscribe({
      next: (response) => { this.channels.update((channels) => channels.filter((item) => item.id !== channel.id)); this.feedback.set(response.message); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to delete channel.'); },
    });
  }

  assignMember(channel: Channel, userIdValue: string): void {
    const userId = Number(userIdValue);
    if (!this.requesterId || !this.group || !Number.isInteger(userId)) return;
    this.api.addChannelMember(this.group.id, channel.id, userId, this.requesterId).subscribe({
      next: (updated) => { this.channels.update((channels) => channels.map((item) => item.id === channel.id ? updated : item)); this.feedback.set('Member assigned.'); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to assign member.'); },
    });
  }

  removeChannelMember(channel: Channel, userId: number): void {
    if (!this.requesterId || !this.group) return;
    this.api.removeChannelMember(this.group.id, channel.id, userId, this.requesterId).subscribe({
      next: (updated) => { this.channels.update((channels) => channels.map((item) => item.id === channel.id ? updated : item)); this.feedback.set('Member removed.'); },
      error: (error) => { this.feedback.set(error?.error?.message || 'Failed to remove member.'); },
    });
  }

  memberName(userId: number): string {
    const member = this.members().find((item) => item.id === userId);
    return member ? `${member.firstName} ${member.lastName}` : `User ${userId}`;
  }

  openReasonDialog(title: string, action: (reason: string) => void): void {
    this.reasonValue = '';
    this.reasonError = '';
    this.reasonDialog.set({ title, action });
  }

  closeReasonDialog(): void {
    this.reasonDialog.set(null);
  }

  submitReason(): void {
    const reason = this.reasonValue.trim();
    if (!reason || reason.length > 500) {
      this.reasonError = 'Enter a reason between 1 and 500 characters.';
      return;
    }
    const action = this.reasonDialog()?.action;
    this.closeReasonDialog();
    action?.(reason);
  }
}
