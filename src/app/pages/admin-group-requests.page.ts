import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AppRequest } from '../models/request';
import { ApiService } from '../services/api.service';
import { AuthenticatedShellComponent } from '../authenticated-shell.component';

@Component({
  selector: 'app-admin-group-requests-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
    <main class="page">
      <h1>Super Admin - Group Requests</h1>
      <a routerLink="/dashboard">Back to Dashboard</a>

      <section class="card">
        <button (click)="loadRequests()">Refresh Pending Requests</button>
        <p *ngIf="feedback()">{{ feedback() }}</p>

        <div *ngFor="let request of requests()" class="request-card">
          <h3>{{ request.proposedName }}</h3>
          <p>Description: {{ request.description }}</p>
          <p>Minimum Age: {{ request.minimumAge }}</p>
          <p>Theme: {{ request.themeColor }}</p>
          <p>Requested By: {{ request.requesterName || ('User #' + request.requesterId) }} <span *ngIf="request.requesterEmail">({{ request.requesterEmail }})</span></p>
          <p>Submitted: {{ request.createdAt | date:'medium' }}</p>
          <p *ngIf="request.message">Message: {{ request.message }}</p>

          <div class="actions">
            <button (click)="approve(request.id)">Approve</button>
            <input
              [(ngModel)]="rejectionReasons[request.id]"
              maxlength="500"
              placeholder="Rejection reason"
            />
            <button (click)="reject(request.id)">Reject</button>
          </div>
        </div>
      </section>
    </main>
    </app-authenticated-shell>
  `,
  styles: [
    `
      .page {
        max-width: 900px;
        margin: 2rem auto;
        padding: 0 1rem;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }
      .card {
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 1rem;
        margin-top: 1rem;
      }
      .request-card {
        border-top: 1px solid #ececec;
        margin-top: 1rem;
        padding-top: 1rem;
      }
      .actions {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
    `,
  ],
})
export class AdminGroupRequestsPage implements OnInit {
  requesterId: number | null = null;
  requests = signal<AppRequest[]>([]);
  rejectionReasons: Record<number, string> = {};
  feedback = signal('');

  constructor(
    private readonly api: ApiService
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    this.requesterId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : null;
    this.loadRequests();
  }

  loadRequests(): void {
    if (!this.requesterId) {
      return;
    }

    this.api.getAdminGroupRequests(this.requesterId).subscribe({
      next: (requests) => {
        this.requests.set(requests);
        this.feedback.set('');
      },
      error: (error) => {
        this.requests.set([]);
        this.feedback.set(error?.error?.message || 'Failed to load pending requests.');
      },
    });
  }

  approve(requestId: number): void {
    if (!this.requesterId) {
      return;
    }

    this.api.approveGroupRequest(requestId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback.set(response.message);
        this.loadRequests();
      },
      error: (error) => {
        this.feedback.set(error?.error?.message || 'Approve failed.');
      },
    });
  }

  reject(requestId: number): void {
    if (!this.requesterId) {
      return;
    }

    const reason = this.rejectionReasons[requestId] || '';
    if (!reason.trim() || reason.trim().length > 500) {
      this.feedback.set('Enter a rejection reason between 1 and 500 characters.');
      return;
    }
    this.api.rejectGroupRequest(requestId, this.requesterId, reason).subscribe({
      next: (response) => {
        this.feedback.set(response.message);
        this.loadRequests();
      },
      error: (error) => {
        this.feedback.set(error?.error?.message || 'Reject failed.');
      },
    });
  }
}
