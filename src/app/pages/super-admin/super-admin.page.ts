import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuditLog } from '../../models/audit-log';
import { calculateAge, User } from '../../models/user';
import { AuthenticatedShellComponent } from '../../authenticated-shell.component';

@Component({
  selector: 'app-super-admin-page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
    <main class="admin-page">
      <div class="admin-breadcrumb"><span>Better Chat</span><span>/</span><span>Super Admin</span><div class="admin-actions"><a routerLink="/admin/group-requests">Group requests</a><a routerLink="/dashboard">Back to dashboard</a></div></div>
      <div class="admin-heading"><h1>Super Admin</h1><p>Monitor system activity and manage users, groups, and requests.</p></div>
      <p *ngIf="message()" class="message">{{ message() }}</p>
      <div *ngIf="reasonDialog()" class="reason-modal" role="dialog" aria-modal="true" aria-labelledby="reason-title">
        <div class="reason-dialog">
          <h2 id="reason-title">Reason for rejection</h2>
          <textarea [(ngModel)]="reasonValue" maxlength="500" placeholder="Enter a reason"></textarea>
          <p *ngIf="reasonError" class="message">{{ reasonError }}</p>
          <div class="reason-actions">
            <button type="button" (click)="reasonDialog.set(null)">Cancel</button>
            <button type="button" (click)="submitReason()">Submit</button>
          </div>
        </div>
      </div>
      <section class="summary-grid">
        <article><div class="summary-icon orange">G</div><div><strong>{{ groupDeletionRequests().length }}</strong><b>Group deletions</b><span>Pending deletion requests</span></div></article>
        <article><div class="summary-icon purple">S</div><div><strong>{{ deletionRequests().length }}</strong><b>Account deletions</b><span>Pending account deletion requests</span></div></article>
        <article><div class="summary-icon red">R</div><div><strong>{{ userReports().length }}</strong><b>User reports</b><span>Pending user reports</span></div></article>
        <article><div class="summary-icon green">U</div><div><strong>{{ users().length }}</strong><b>Users</b><span>Registered in system</span></div></article>
        <article><div class="summary-icon blue">A</div><div><strong>{{ logs().length }}</strong><b>Audit events</b><span>Recent system activities</span></div></article>
      </section>
      <details class="panel admin-panel">
        <summary class="panel-heading"><div><h2>Users</h2><p>View and manage all system users.</p></div></summary>
        <div class="user-row heading"><span>User</span><span>System Role</span><span>Group Admin Of</span><span>Groups</span><span>Status</span><span>Actions</span></div>
        <div *ngFor="let user of users()" class="user-row"><span class="user-cell"><i>{{ user.firstName.charAt(0).toUpperCase() }}</i><span><b>{{ user.firstName }} {{ user.lastName }}</b><small>{{ user.email }}</small></span></span><span><em [class]="'role-' + user.role">{{ user.role }}</em></span><span>{{ user.adminGroupNames.join(', ') || 'None' }}</span><span>{{ user.groupIds.length || 0 }}</span><span><em [class]="user.banned || user.groupBanned ? 'status-banned' : 'status-active'">{{ user.banned ? 'System banned' : (user.groupBanned ? 'Group banned' : 'Active') }}</em></span><button type="button" class="view-button" (click)="selectUser(user)">View</button></div>
        <h3>Permanently blocked emails</h3>
        <p *ngIf="bannedEmails().length === 0" class="blocked-email">None</p>
        <p *ngFor="let email of bannedEmails()" class="blocked-email">{{ email }}</p>
      </details>
      <div *ngIf="selectedUser()" class="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-detail-title">
        <div class="user-dialog">
          <button type="button" class="close-button" (click)="selectedUser.set(null)" aria-label="Close user details">X</button>
          <h2 id="user-detail-title">{{ selectedUser()!.firstName }} {{ selectedUser()!.lastName }}</h2>
          <p>{{ selectedUser()!.email }} · Age {{ userAge(selectedUser()!) }}</p>
          <p><strong>System role:</strong> {{ selectedUser()!.role }}</p>
          <h3>Group memberships</h3>
          <p *ngIf="selectedUser()!.groupMemberships.length === 0">No group memberships yet.</p>
          <ul><li *ngFor="let membership of selectedUser()!.groupMemberships">{{ membership.name }} <em>{{ membership.isAdmin ? 'Group Admin' : 'Member' }}</em></li></ul>
          <h3>Channel access</h3>
          <p *ngIf="selectedUser()!.channelMemberships.length === 0">No channel access yet.</p>
          <ul><li *ngFor="let channel of selectedUser()!.channelMemberships">{{ channel.name }} <small>({{ channel.groupName }})</small></li></ul>
        </div>
      </div>
      <details class="panel admin-panel" open>
        <summary class="panel-heading"><div><h2>Audit Log</h2><p>Review important system activity and changes.</p></div></summary>
        <div class="audit-toolbar"><label>Filter by type <select [(ngModel)]="auditFilter"><option value="all">All Events</option><option *ngFor="let type of auditTypes()" [value]="type">{{ type }}</option></select></label><input [(ngModel)]="auditSearch" placeholder="Search by user, event or details..." aria-label="Search audit log" /></div>
        <div class="audit-table-head"><span>Date & Time</span><span>Event</span><span>Actor</span><span>Target / Details</span></div>
        <div *ngFor="let log of filteredLogs" class="log-row"><time>{{ log.createdAt | date:'mediumDate' }}<small>{{ log.createdAt | date:'shortTime' }}</small></time><span class="event-cell"><span><strong>{{ log.action }}</strong><small>System activity recorded.</small></span></span><span>user #{{ log.actorUserId }}<small>System user</small></span><span>{{ log.targetType }} #{{ log.targetId }}<small>{{ log.details | json }}</small></span></div>
      </details>
      <div class="deletion-grid">
        <section class="panel deletion-panel"><h2>Pending User Reports</h2><p class="panel-subtitle">Review reports submitted by Group Admins.</p><p *ngIf="userReports().length === 0" class="empty-request"><strong>No pending user reports</strong><span>All clear! There are no reports awaiting review.</span></p><div *ngFor="let report of userReports()" class="log-row"><span>Reported: {{ report.reportedUserName }}</span><span>By: {{ report.reportedByName }}</span><span>Group: {{ report.groupName }}</span><span>Reason: {{ report.reason }}<small>{{ report.createdAt | date:'mediumDate' }}</small></span><button type="button" (click)="reviewReport(report.id)">Mark Reviewed</button></div></section>
        <section class="panel deletion-panel"><h2>Pending Account Deletion Requests</h2><p class="panel-subtitle">Review and take action on account deletion requests.</p><p *ngIf="deletionRequests().length === 0" class="empty-request"><strong>No pending account deletion requests</strong><span>All clear! There are no account deletion requests awaiting review.</span></p><div *ngFor="let request of deletionRequests()" class="log-row"><span>User #{{ request.targetUserId }}</span><span>Requested by User #{{ request.requesterId }}</span><span>Reason: {{ request.reason }}</span><button type="button" (click)="approveDeletion(request.id)">Approve permanent deletion</button><button type="button" (click)="rejectDeletion(request.id)">Reject</button></div></section>
        <section class="panel deletion-panel"><h2>Pending Group Deletion Requests</h2><p class="panel-subtitle">Review and take action on group deletion requests.</p><p *ngIf="groupDeletionRequests().length === 0" class="empty-request"><strong>No pending group deletion requests</strong><span>All clear! There are no group deletion requests awaiting review.</span></p><div *ngFor="let request of groupDeletionRequests()" class="log-row"><span>Group #{{ request.groupId }}</span><span>Requested by User #{{ request.requesterId }}</span><button type="button" (click)="approveGroupDeletion(request.id)">Approve group deletion</button><button type="button" (click)="rejectGroupDeletion(request.id)">Reject</button></div></section>
      </div>
    </main>
    </app-authenticated-shell>
  `,
  styles: [`
    .admin-page {
      min-height: 100vh;
      background: var(--bg-light);
      color: var(--dark);
      padding-bottom: 40px;
    }

    .admin-breadcrumb { display:flex; align-items:center; gap:10px; margin:0 auto 18px; padding:12px 18px; max-width:var(--max-content-width); background:var(--bg-white); border:1px solid var(--grey-lighter); border-radius:var(--radius-md); color:var(--grey); font-size:12px; }
    .admin-breadcrumb span:first-child { color:var(--dark); }
    .admin-actions { display:flex; gap:8px; margin-left:auto; }
    .admin-actions a { padding:8px 11px; border:1px solid var(--grey-lighter); border-radius:var(--radius-md); color:var(--dark); text-decoration:none; font-size:12px; font-weight:600; }
    .admin-actions a:hover { border-color:var(--primary-orange); color:var(--primary-orange); }
    .admin-heading { max-width:var(--max-content-width); margin:0 auto 16px; }
    .admin-heading h1 { margin:0 0 4px; padding:0; }
    .admin-heading p, .panel-heading p { margin:0; color:var(--grey); font-size:12px; }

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

    .admin-panel { overflow:hidden; }
    .admin-panel > .panel-heading { cursor:pointer; list-style:none; }
    .admin-panel > .panel-heading::-webkit-details-marker { display:none; }
    .admin-panel > .panel-heading::before { content:''; width:0; height:0; margin-right:8px; border-left:5px solid transparent; border-right:5px solid transparent; border-top:6px solid var(--primary-orange); }
    .admin-panel[open] > .panel-heading::before { transform:rotate(180deg); }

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
      align-items:center;
      gap:14px;
      padding: 16px;
      background: var(--bg-white);
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-lg);
    }

    .summary-grid strong {
      display:block;
      font-size: 30px;
      font-weight: 700;
      color: var(--primary-orange);
    }

    .summary-grid b { display:block; font-size:13px; }
    .summary-grid span { display:block; margin-top:4px; font-size:11px; }
    .summary-icon { width:44px; height:44px; flex:0 0 44px; display:inline-flex; align-items:center; justify-content:center; border-radius:10px; font-size:22px; }
    .summary-icon.orange { background:#FFF0E4; color:var(--primary-orange); }
    .summary-icon.purple { background:#F0EEFF; color:#4F46E5; }
    .summary-icon.green { background:#E4F7EC; color:#16A34A; }
    .summary-icon.blue { background:#EAF1FF; color:#2563EB; }

    .panel-heading { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px; }
    .panel-heading h2 { margin:0 0 4px; }
    .audit-toolbar { display:flex; align-items:flex-end; gap:12px; margin-bottom:16px; }
    .audit-toolbar label { display:flex; align-items:center; gap:10px; margin:0; white-space:nowrap; }
    .audit-toolbar select, .audit-toolbar input { height:38px; }
    .audit-toolbar input { flex:1; min-width:160px; }
    .audit-toolbar button { height:38px; margin:0; white-space:nowrap; }
    .audit-table-head { display:grid; grid-template-columns:1fr 1.5fr 1fr 1.2fr; padding:10px 12px; background:var(--bg-light); color:var(--charcoal); font-size:11px; font-weight:700; }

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

    .user-row { grid-template-columns: 1.5fr 1fr 1.5fr .6fr .8fr; align-items:center; }
    .user-cell { display:flex; align-items:center; gap:10px; }
    .user-cell i { width:30px; height:30px; display:inline-flex; align-items:center; justify-content:center; border-radius:50%; background:#4F46E5; color:#fff; font-style:normal; font-weight:700; }
    .user-cell b, .user-row > span:not(.user-cell) b { display:block; }
    .user-row > span > small, .user-cell span small { display:block; margin-top:2px; }
    .user-row em { display:inline-block; padding:4px 7px; border-radius:5px; background:#E8EEF8; color:#44546A; font-size:11px; font-style:normal; font-weight:700; }
    .user-row em.role-superAdmin { background:#F0EEFF; color:#6D3DCE; }
    .user-row em.role-groupAdmin { background:#EAF1FF; color:#2563EB; }
    .user-row em.status-active { background:#E4F7EC; color:#15803D; }
    .user-row em.status-banned { background:#FEE2E2; color:#B91C1C; }
    .log-row { grid-template-columns:1fr 1.5fr 1fr 1.2fr; align-items:center; color:var(--charcoal); }
    .log-row time, .log-row > span { display:flex; flex-direction:column; gap:3px; }
    .log-row small { font-size:11px; }
    .event-cell { flex-direction:row !important; align-items:center; gap:10px !important; }
    .event-cell i { width:32px; height:32px; display:inline-flex; align-items:center; justify-content:center; border-radius:7px; background:#F0EEFF; color:#6D3DCE; font-style:normal; }
    .view-button { height:32px; margin:0; padding:6px 10px; background:transparent; border:1px solid var(--grey-lighter); color:var(--dark); }
    .view-button:hover { background:var(--orange-soft); color:var(--primary-orange); }
    .user-modal { position:fixed; inset:0; z-index:300; display:flex; align-items:center; justify-content:center; padding:1rem; background:rgba(23,32,42,.35); }
    .user-dialog { position:relative; width:min(100%, 520px); max-height:90vh; overflow:auto; padding:24px; background:#fff; border-radius:8px; box-shadow:0 16px 40px rgba(23,32,42,.2); }
    .user-dialog h2 { margin:0 0 4px; }
    .user-dialog h3 { margin:18px 0 8px; font-size:14px; }
    .user-dialog p { margin:4px 0; color:var(--grey); font-size:13px; }
    .user-dialog ul { margin:0; padding-left:18px; color:var(--charcoal); font-size:13px; }
    .user-dialog li { margin:6px 0; }
    .close-button { position:absolute; top:12px; right:12px; width:32px; height:32px; margin:0; padding:0; background:transparent; color:var(--grey); font-size:24px; }
    .promotion-row { display:flex; gap:8px; }
    .promotion-row select { flex:1; }
    .deletion-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; max-width:var(--max-content-width); margin:0 auto; }
    .deletion-panel { margin:0; min-height:190px; }
    .panel-subtitle { margin:-10px 0 12px; color:var(--grey); font-size:11px; }
    .empty-request { min-height:108px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; color:#65A95C; text-align:center; }
    .empty-request:first-line { font-size:25px; }
    .empty-request strong { color:var(--dark); font-size:13px; }
    .empty-request span { color:var(--grey); font-size:11px; }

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

    .reason-modal { position: fixed; inset: 0; z-index: 300; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(23, 32, 42, .35); }
    .reason-dialog { width: min(100%, 440px); display: flex; flex-direction: column; gap: 12px; padding: 24px; background: var(--bg-white); border-radius: var(--radius-lg); box-shadow: 0 16px 40px rgba(23, 32, 42, .2); }
    .reason-dialog h2 { margin: 0; font-size: 20px; }
    .reason-dialog textarea { min-height: 110px; resize: vertical; padding: 10px 12px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-md); font: inherit; }
    .reason-actions { display: flex; justify-content: flex-end; gap: 8px; }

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
      .admin-breadcrumb { align-items:flex-start; flex-wrap:wrap; }
      .admin-actions { width:100%; margin-left:0; }
      .admin-actions a { flex:1; text-align:center; }
      .summary-grid { grid-template-columns:1fr 1fr; }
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

      .audit-toolbar { align-items:stretch; flex-direction:column; }
      .audit-toolbar label { align-items:flex-start; flex-direction:column; }
      .audit-table-head { display:none; }
      .deletion-grid { grid-template-columns:1fr; margin:0 16px; }

      .summary-grid article { align-items:flex-start; }
      .user-row { grid-template-columns:1fr; }
      .promotion-row { flex-direction:column; }
    }
  `],
})
export class SuperAdminPage {
  users = signal<(User & { groupIds: number[]; groupMemberships: { groupId: number; name: string; isAdmin: boolean }[]; adminGroupNames: string[]; channelIds: number[]; channelMemberships: { channelId: number; name: string; groupName: string }[]; groupBanned?: boolean })[]>([]);
  bannedEmails = signal<string[]>([]);
  logs = signal<AuditLog[]>([]);
  groupDeletionRequests = signal<import('../../models/request').AppRequest[]>([]);
  deletionRequests = signal<import('../../models/request').AppRequest[]>([]);
  userReports = signal<(import('../../models/request').AppRequest & { reportedUserName?: string; reportedByName?: string; groupName?: string })[]>([]);
  auditFilter = 'all';
  auditSearch = '';
  message = signal('');
  reasonDialog = signal<{ id: number; type: 'group' | 'account' } | null>(null);
  reasonValue = '';
  reasonError = '';
  selectedUser = signal<(User & { groupIds: number[]; groupMemberships: { groupId: number; name: string; isAdmin: boolean }[]; adminGroupNames: string[]; channelIds: number[]; channelMemberships: { channelId: number; name: string; groupName: string }[]; groupBanned?: boolean }) | null>(null);

  auditTypes(): string[] {
    return [...new Set(this.logs().map((log) => log.action))];
  }
  get filteredLogs(): AuditLog[] {
    const search = this.auditSearch.trim().toLowerCase();
    return this.logs().filter((log) => {
      const matchesType = this.auditFilter === 'all' || log.action === this.auditFilter;
      const matchesSearch = !search || `${log.action} ${log.actorUserId} ${log.targetType} ${log.targetId} ${JSON.stringify(log.details)}`.toLowerCase().includes(search);
      return matchesType && matchesSearch;
    });
  }

  constructor(private readonly api: ApiService) {}

  userAge(user: User): number | undefined {
    return user.age ?? (user.dateOfBirth ? calculateAge(user.dateOfBirth) : undefined);
  }

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.getAdminUsers(userId).subscribe({ next: (users) => this.users.set(users), error: (error) => this.message.set(error?.error?.message || 'Failed to load users.') });
    this.api.getBannedEmails(userId).subscribe({ next: (emails) => this.bannedEmails.set(emails), error: (error) => this.message.set(error?.error?.message || 'Failed to load banned emails.') });
    this.api.getAuditLogs(userId).subscribe({ next: (logs) => this.logs.set(logs), error: (error) => this.message.set(error?.error?.message || 'Failed to load audit logs.') });
    this.api.getGroupDeletionRequests(userId).subscribe({ next: (requests) => this.groupDeletionRequests.set(requests), error: (error) => this.message.set(error?.error?.message || 'Failed to load group deletion requests.') });
    this.api.getUserDeletionRequests(userId).subscribe({ next: (requests) => this.deletionRequests.set(requests), error: (error) => this.message.set(error?.error?.message || 'Failed to load account deletion requests.') });
    this.api.getUserReports(userId).subscribe({ next: (reports) => this.userReports.set(reports), error: (error) => this.message.set(error?.error?.message || 'Failed to load user reports.') });
  }

  reviewReport(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.reviewUserReport(requestId, userId).subscribe({ next: (response) => { this.message.set(response.message); this.userReports.update((reports) => reports.filter((report) => report.id !== requestId)); }, error: (error) => { this.message.set(error?.error?.message || 'Failed to review report.'); } });
  }

  approveGroupDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.approveGroupDeletion(requestId, userId).subscribe({ next: (response) => { this.message.set(response.message); this.groupDeletionRequests.update((requests) => requests.filter((request) => request.id !== requestId)); }, error: (error) => { this.message.set(error?.error?.message || 'Failed to approve group deletion.'); } });
  }

  rejectGroupDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.reasonValue = '';
    this.reasonError = '';
    this.reasonDialog.set({ id: requestId, type: 'group' });
  }

  approveDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.api.approveUserDeletion(requestId, userId).subscribe({ next: (response) => { this.message.set(response.message); this.deletionRequests.update((requests) => requests.filter((request) => request.id !== requestId)); this.ngOnInit(); }, error: (error) => { this.message.set(error?.error?.message || 'Failed to approve account deletion.'); } });
  }

  rejectDeletion(requestId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    if (!userId) return;
    this.reasonValue = '';
    this.reasonError = '';
    this.reasonDialog.set({ id: requestId, type: 'account' });
  }

  // Dispatch the validated reason to the matching group- or account-deletion workflow.
  submitReason(): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as User).id) : 0;
    const dialog = this.reasonDialog();
    const reason = this.reasonValue.trim();
    if (!userId || !dialog) return;
    if (!reason || reason.length > 500) {
      this.reasonError = 'Enter a reason between 1 and 500 characters.';
      return;
    }
    this.reasonDialog.set(null);
    if (dialog.type === 'group') {
      this.api.rejectGroupDeletion(dialog.id, userId, reason).subscribe({ next: (response) => { this.message.set(response.message); this.groupDeletionRequests.update((requests) => requests.filter((request) => request.id !== dialog.id)); }, error: (error) => { this.message.set(error?.error?.message || 'Failed to reject group deletion.'); } });
    } else {
      this.api.rejectUserDeletion(dialog.id, userId, reason).subscribe({ next: (response) => { this.message.set(response.message); this.deletionRequests.update((requests) => requests.filter((request) => request.id !== dialog.id)); }, error: (error) => { this.message.set(error?.error?.message || 'Failed to reject account deletion.'); } });
    }
  }

  selectUser(user: (User & { groupIds: number[]; groupMemberships: { groupId: number; name: string; isAdmin: boolean }[]; adminGroupNames: string[]; channelIds: number[]; channelMemberships: { channelId: number; name: string; groupName: string }[]; groupBanned?: boolean })): void {
    this.selectedUser.set(user);
  }

}
