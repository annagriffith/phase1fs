import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { AppRequest, RequestStatus } from '../models/request';
import { Group } from '../models/group';
import { AuthenticatedShellComponent } from '../authenticated-shell.component';

type RequestFilter = 'all' | RequestStatus;

@Component({
  selector: 'app-requests-page',
  standalone: true,
  imports: [CommonModule, FormsModule, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
      <div class="page-header">
        <h1>My Requests</h1>
        <p class="page-subtitle">Track every request you have submitted.</p>
      </div>

      <section class="request-summary">
        <div><strong>{{ requests().length }}</strong><span>Total requests</span></div>
        <div><strong>{{ countByStatus('pending') }}</strong><span>Pending</span></div>
        <div><strong>{{ countByStatus('approved') }}</strong><span>Approved</span></div>
        <div><strong>{{ countByStatus('rejected') }}</strong><span>Rejected</span></div>
      </section>

      <section class="request-panel">
        <div class="request-toolbar">
          <div><h2>Request history</h2><p>Requests remain here after they are reviewed.</p></div>
          <label>Show <select [ngModel]="filter()" (ngModelChange)="filter.set($event)"><option value="all">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label>
        </div>

        <div *ngIf="filteredRequests().length === 0" class="empty-state">No requests match this filter.</div>
        <div *ngIf="message()" class="alert alert-error">{{ message() }}</div>
        <article *ngFor="let request of filteredRequests()" class="request-card">
          <div class="request-type-icon" [class]="'type-' + request.type" aria-hidden="true">{{ typeIcon(request.type) }}</div>
          <div class="request-details">
            <div class="request-card-heading"><h3>{{ requestTitle(request) }}</h3><span class="status-badge" [class]="'status-' + request.status">{{ request.status | titlecase }}</span></div>
            <p class="request-context">{{ requestContext(request) }}</p>
            <p *ngIf="request.description" class="request-description">{{ request.description }}</p>
            <p *ngIf="request.rejectionReason" class="rejection-reason"><strong>Reason:</strong> {{ request.rejectionReason }}</p>
            <small>Submitted {{ request.createdAt | date:'medium' }}<span *ngIf="request.reviewedAt"> · Reviewed {{ request.reviewedAt | date:'mediumDate' }}</span></small>
          </div>
        </article>
      </section>
    </app-authenticated-shell>
  `,
  styles: [`
    .page-header { margin-bottom: 20px; }
    .request-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .request-summary div { padding: 16px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-lg); background: var(--bg-white); }
    .request-summary strong { display: block; color: var(--primary-orange); font-size: 26px; }
    .request-summary span { color: var(--grey); font-size: 12px; }
    .request-panel { padding: 20px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-lg); background: var(--bg-white); }
    .request-toolbar { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--grey-lighter); }
    .request-toolbar h2 { margin: 0 0 4px; font-size: 18px; }
    .request-toolbar p { margin: 0; color: var(--grey); font-size: 12px; }
    .request-toolbar label { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--grey); font-size: 12px; }
    .request-toolbar select { height: 38px; }
    .request-card { display: flex; gap: 14px; padding: 16px 0; border-bottom: 1px solid var(--grey-lighter); }
    .request-card:last-child { border-bottom: 0; }
    .request-type-icon { width: 40px; height: 40px; flex: 0 0 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px; background: var(--orange-soft); color: var(--primary-orange); font-size: 20px; font-weight: 700; }
    .type-createGroup { background: #EAF1FF; color: #2563EB; }
    .type-createChannel { background: #E4F7EC; color: #16A34A; }
    .request-details { flex: 1; min-width: 0; }
    .request-card-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .request-card h3 { margin: 0; font-size: 14px; }
    .request-context, .request-description { margin: 4px 0; color: var(--charcoal); font-size: 13px; }
    .request-description { color: var(--grey); }
    .request-details small { color: var(--grey); font-size: 11px; }
    .rejection-reason { margin: 8px 0 4px; padding: 8px 10px; border-radius: var(--radius-md); background: var(--danger-light); color: #7F1D1D; font-size: 12px; }
    .status-badge { display: inline-block; padding: 4px 8px; border-radius: var(--radius-sm); font-size: 11px; font-weight: 700; text-transform: capitalize; }
    .status-pending { background: var(--warning-light); color: #78350F; }
    .status-approved { background: var(--success-light); color: #065F46; }
    .status-rejected { background: var(--danger-light); color: #7F1D1D; }
    .empty-state { padding: 48px 16px; color: var(--grey); text-align: center; }
    @media (max-width: 700px) { .request-summary { grid-template-columns: 1fr 1fr; } .request-toolbar { align-items: stretch; flex-direction: column; } .request-card-heading { align-items: flex-start; flex-direction: column; gap: 6px; } }
  `],
})
export class RequestsPage implements OnInit {
  requests = signal<AppRequest[]>([]);
  groups = signal<Group[]>([]);
  filter = signal<RequestFilter>('all');
  message = signal('');

  filteredRequests(): AppRequest[] {
    return this.filter() === 'all' ? this.requests() : this.requests().filter((request) => request.status === this.filter());
  }

  constructor(private readonly api: ApiService) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const userId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : 0;
    if (!userId) return;
    this.api.getUserRequests(userId).subscribe({
      next: (requests) => this.requests.set(requests),
      error: (error) => this.message.set(error?.error?.message || 'Failed to load your requests.'),
    });
    this.api.getGroups().subscribe({
      next: (groups) => this.groups.set(groups),
      error: (error) => this.message.set(error?.error?.message || 'Failed to load groups.'),
    });
  }

  countByStatus(status: RequestStatus): number { return this.requests().filter((request) => request.status === status).length; }

  requestTitle(request: AppRequest): string {
    if (request.type === 'joinGroup') return 'Join group request';
    if (request.type === 'createGroup') return 'New group request';
    if (request.type === 'createChannel') return 'Channel proposal';
    if (request.type === 'deleteGroup') return 'Group deletion request';
    return 'Member report';
  }

  requestContext(request: AppRequest): string {
    const groupName = request.groupId ? this.groups().find((group) => group.id === request.groupId)?.name : undefined;
    if (request.type === 'createGroup') return request.proposedName || 'New group';
    if (request.type === 'createChannel') return `${groupName || 'Group'} · ${request.proposedName || 'New channel'}`;
    return groupName || (request.groupId ? `Group #${request.groupId}` : 'System request');
  }

  typeIcon(type: AppRequest['type']): string { return type === 'createChannel' ? '#' : type === 'createGroup' ? '+' : type === 'joinGroup' ? 'J' : 'R'; }
}
