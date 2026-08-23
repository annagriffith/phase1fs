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
      <header><a routerLink="/dashboard">Better Chat</a><a routerLink="/dashboard">Back to dashboard</a></header>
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
        <div *ngFor="let user of users" class="user-row"><span>{{ user.firstName }} {{ user.lastName }}<br /><small>{{ user.email }}</small></span><span>{{ user.role }}<br /><small>{{ user.banned ? 'Banned' : 'Active' }}</small></span><span>{{ user.groupIds.join(', ') || 'None' }}</span><span>{{ user.channelIds.join(', ') || 'None' }}</span></div>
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
    .admin-page { min-height:100vh; color:#17202a; padding-bottom:3rem; background:#f4f7f9; }
    header { height:64px; display:flex; justify-content:space-between; align-items:center; padding:0 4%; border-bottom:1px solid #dfe5ea; background:#ffffff; }
    header a { color:inherit; text-decoration:none; }
    h1, .panel { width:min(92%, 1000px); margin-left:auto; margin-right:auto; }
    h1 { margin-top:2rem; }
    .panel { border:1px solid #dfe5ea; border-radius:12px; background:#ffffff; margin-top:1.5rem; overflow:hidden; box-shadow:0 8px 22px rgba(23,32,42,.05); }
    h2 { font-size:1.1rem; padding:0 1rem; }
    .user-row { display:grid; grid-template-columns:2fr 1.2fr 1fr 1fr; gap:1rem; padding:.8rem 1rem; border-top:1px solid #ddd; font-size:.82rem; }
    .heading { font-weight:600; background:#eef3f7; }
    small { font-size:.72rem; color:#555; }
    .log-row { display:grid; grid-template-columns:145px 1.3fr 1fr 2fr; gap:1rem; padding:.75rem 1rem; border-top:1px solid #edf0f3; font-size:.78rem; }
    label { display:block; padding:0 1rem .8rem; font-size:.8rem; }
    .message { width:min(92%, 1000px); margin:1rem auto; }
    h3, .blocked-email { margin-left:1rem; margin-right:1rem; }
    .summary-grid { width:min(92%,1000px); margin:1.5rem auto 0; display:grid; grid-template-columns:repeat(4,1fr); gap:.8rem; }
    .summary-grid article { display:flex; flex-direction:column; gap:.3rem; padding:1rem; border:1px solid #dfe5ea; border-radius:12px; background:#fff; box-shadow:0 8px 22px rgba(23,32,42,.05); }
    .summary-grid strong { font-size:1.8rem; color:#2563eb; }
    .summary-grid span { color:#66717d; font-size:.78rem; }
    @media (max-width:700px) { .user-row, .log-row { grid-template-columns:1fr; gap:.25rem; } .summary-grid { grid-template-columns:repeat(2,1fr); } }
  `],
})
export class SuperAdminPage {
  users: (User & { groupIds: number[]; channelIds: number[] })[] = [];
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
