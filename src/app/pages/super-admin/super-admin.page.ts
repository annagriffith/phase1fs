import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuditLog } from '../../models/audit-log';
import { User } from '../../models/user';

@Component({
  selector: 'app-super-admin-page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <main class="admin-page">
      <header><a routerLink="/dashboard">Better Chat</a><span><a routerLink="/admin/group-requests">Group requests</a> <a routerLink="/dashboard">Back to dashboard</a></span></header>
      <h1>Super Admin</h1>
      <p *ngIf="message" class="message">{{ message }}</p>
      <section class="summary-grid">
        <article><strong>{{ groupDeletionRequests.length }}</strong><span>Group deletions</span></article>
        <article><strong>{{ deletionRequests.length }}</strong><span>System requests</span></article>
        <article><strong>{{ users.length }}</strong><span>Users</span></article>
        <article><strong>{{ logs.length }}</strong><span>Audit events</span></article>
      </section>
      <section class="panel">
        <h2>User Administration</h2>
        <div class="user-row heading"><span>User</span><span>Role / status</span><span>Groups</span><span>Channels</span></div>
        <div *ngFor="let user of users" class="user-row"><span>{{ user.firstName }} {{ user.lastName }}<br /><small>{{ user.email }}</small></span><span>{{ user.role }}<br /><small>{{ user.banned ? 'System banned' : (user.groupBanned ? 'Banned from a group' : 'Active') }}</small></span><span>{{ user.groupIds.join(', ') || 'None' }}</span><span>{{ user.channelIds.join(', ') || 'None' }}</span></div>
        <h3>Permanently blocked emails</h3>
        <p *ngIf="bannedEmails.length === 0" class="blocked-email">None</p>
        <p *ngFor="let email of bannedEmails" class="blocked-email">{{ email }}</p>
      </section>
      <section class="panel">
        <h2>Audit Log</h2>
        <label>Filter by type <select [(ngModel)]="auditFilter"><option value="all">All</option><option *ngFor="let type of auditTypes" [value]="type">{{ type }}</option></select></label>
        <div *ngFor="let log of filteredLogs" class="log-row"><time>{{ log.createdAt | date:'short' }}</time><strong>{{ log.action }}</strong><span>{{ log.targetType }} #{{ log.targetId }}</span><small>{{ log.details | json }}</small></div>
      </section>
      <section class="panel"><h2>Pending System Deletion Requests</h2><p *ngIf="deletionRequests.length === 0">No pending deletion requests.</p><div *ngFor="let request of deletionRequests" class="log-row"><span>User #{{ request.targetUserId }}</span><span>Requested by User #{{ request.requesterId }}</span><button type="button" (click)="approveDeletion(request.id)">Approve permanent deletion</button></div></section>
      <section class="panel"><h2>Pending Group Deletion Requests</h2><p *ngIf="groupDeletionRequests.length === 0">No pending group deletion requests.</p><div *ngFor="let request of groupDeletionRequests" class="log-row"><span>Group #{{ request.groupId }}</span><span>Requested by User #{{ request.requesterId }}</span><button type="button" (click)="approveGroupDeletion(request.id)">Approve group deletion</button><button type="button" (click)="rejectGroupDeletion(request.id)">Reject</button></div></section>
    </main>
  `,
  styles: [`
    .admin-page {
      min-height: 100vh;
      background: var(--bg-light);
      color: var(--dark);
      padding-bottom: 40px;
    }

    header {
      height: var(--header-height);
      background: var(--bg-white);
      border-bottom: 1px solid var(--grey-lighter);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 var(--content-padding);
    }

    header a {
      color: var(--dark);
      text-decoration: none;
      font-weight: 500;
      font-size: 14px;
    }

    header a:hover {
      color: var(--primary-orange);
    }

    h1 {
      max-width: var(--max-content-width);
      margin: 32px auto 16px;
      padding: 0 var(--content-padding);
      font-size: 28px;
      font-weight: 700;
    }

    .panel {
      max-width: var(--max-content-width);
      margin: 24px auto;
      padding: 24px;
      background: var(--bg-white);
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-lg);
    }

    h2 {
      font-size: 20px;
      font-weight: 600;
      margin: 0 0 16px 0;
    }

    h3 {
      font-size: 16px;
      font-weight: 600;
      margin: 24px 0 12px 0;
    }

    .summary-grid {
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 0 var(--content-padding);
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .summary-grid article {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 16px;
      background: var(--bg-white);
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-lg);
    }

    .summary-grid strong {
      font-size: 24px;
      font-weight: 700;
      color: var(--primary-orange);
    }

    .summary-grid span {
      font-size: 13px;
      color: var(--grey);
    }

    .user-row,
    .log-row {
      display: grid;
      gap: 12px;
      padding: 12px;
      border-top: 1px solid var(--grey-lighter);
      font-size: 13px;
    }

    .user-row.heading,
    .log-row.heading {
      background: var(--bg-light);
      border-top: none;
      font-weight: 600;
      padding: 8px 12px;
      font-size: 12px;
    }

    .blocked-email {
      font-size: 13px;
      padding: 8px 0;
      color: var(--grey);
    }

    label {
      font-size: 14px;
      font-weight: 500;
      color: var(--dark);
      margin-bottom: 8px;
      display: block;
    }

    select {
      padding: 8px 12px;
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-md);
      font-size: 14px;
      background: var(--bg-white);
    }

    .message {
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 0 var(--content-padding);
      font-size: 14px;
      color: #065F46;
    }

    button {
      background: var(--primary-orange);
      color: white;
      border: none;
      border-radius: var(--radius-md);
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: background 160ms;
      margin-right: 8px;
    }

    button:hover {
      background: #EA580C;
    }

    small {
      font-size: 12px;
      color: var(--grey);
    }

    @media (max-width: 768px) {
      h1 {
        font-size: 24px;
      }

      .panel {
        margin: 16px;
        padding: 16px;
      }

      .user-row,
      .log-row {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class SuperAdminPage {
  users: (User & { groupIds: number[]; channelIds: number[]; groupBanned?: boolean })[] = [];
  bannedEmails: string[] = [];
  logs: AuditLog[] = [];
  deletionRequests: import('../../models/request').AppRequest[] = [];
  groupDeletionRequests: import('../../models/request').AppRequest[] = [];
  auditFilter = 'all';
  message = '';

  get auditTypes(): string[] { return [...new Set(this.logs.map((log) => log.action))]; }
  get filteredLogs(): AuditLog[] { return this.auditFilter === 'all' ? this.logs : this.logs.filter((log) => log.action === this.auditFilter); }

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.getAdminUsers(userId).subscribe({ next: (users) => { this.users = users; this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Failed to load users.'; this.changeDetector.markForCheck(); } });
    this.api.getBannedEmails(userId).subscribe({ next: (emails) => { this.bannedEmails = emails; this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Failed to load banned emails.'; this.changeDetector.markForCheck(); } });
    this.api.getAuditLogs(userId).subscribe({ next: (logs) => { this.logs = logs; this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Failed to load audit logs.'; this.changeDetector.markForCheck(); } });
    this.api.getUserDeletionRequests(userId).subscribe({ next: (requests) => { this.deletionRequests = requests; this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Failed to load deletion requests.'; this.changeDetector.markForCheck(); } });
    this.api.getGroupDeletionRequests(userId).subscribe({ next: (requests) => { this.groupDeletionRequests = requests; this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Failed to load group deletion requests.'; this.changeDetector.markForCheck(); } });
  }

  approveDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.approveUserDeletion(requestId, userId).subscribe({ next: (response) => { this.message = response.message; this.deletionRequests = this.deletionRequests.filter((request) => request.id !== requestId); }, error: (error) => { this.message = error?.error?.message || 'Failed to approve deletion.'; } });
  }

  approveGroupDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.approveGroupDeletion(requestId, userId).subscribe({ next: (response) => { this.message = response.message; this.groupDeletionRequests = this.groupDeletionRequests.filter((request) => request.id !== requestId); }, error: (error) => { this.message = error?.error?.message || 'Failed to approve group deletion.'; } });
  }

  rejectGroupDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    const reason = window.prompt('Reason for rejection') || '';
    if (!userId || !reason) return;
    this.api.rejectGroupDeletion(requestId, userId, reason).subscribe({ next: (response) => { this.message = response.message; this.groupDeletionRequests = this.groupDeletionRequests.filter((request) => request.id !== requestId); }, error: (error) => { this.message = error?.error?.message || 'Failed to reject group deletion.'; } });
  }
}
