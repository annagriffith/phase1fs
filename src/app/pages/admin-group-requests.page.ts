import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AppRequest } from '../models/request';
import { User } from '../models/user';
import { ApiService } from '../services/api.service';
import { SessionService } from '../services/session.service';

@Component({
  selector: 'app-admin-group-requests-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="page">
      <h1>Super Admin - Group Requests</h1>
      <a routerLink="/dashboard">Back to Dashboard</a>

      <section class="card">
        <label for="userSelect">Current User</label>
        <select id="userSelect" [(ngModel)]="requesterId" (ngModelChange)="onUserChange()">
          <option *ngFor="let user of users" [ngValue]="user.id">
            {{ user.firstName }} {{ user.lastName }} ({{ user.role }})
          </option>
        </select>

        <button (click)="loadRequests()">Refresh Pending Requests</button>
        <p *ngIf="feedback">{{ feedback }}</p>

        <div *ngFor="let request of requests" class="request-card">
          <h3>{{ request.proposedName }}</h3>
          <p>Description: {{ request.description }}</p>
          <p>Minimum Age: {{ request.minimumAge }}</p>
          <p>Theme: {{ request.themeColor }}</p>
          <p>Requested By User ID: {{ request.requesterId }}</p>
          <p *ngIf="request.message">Message: {{ request.message }}</p>

          <div class="actions">
            <button (click)="approve(request.id)">Approve</button>
            <input
              [(ngModel)]="rejectionReasons[request.id]"
              placeholder="Rejection reason"
            />
            <button (click)="reject(request.id)">Reject</button>
          </div>
        </div>
      </section>
    </main>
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
  users: User[] = [];
  requesterId: number | null = null;
  requests: AppRequest[] = [];
  rejectionReasons: Record<number, string> = {};
  feedback = '';

  constructor(
    private readonly api: ApiService,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    this.api.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.requesterId = this.session.getCurrentUserId() ?? users[0]?.id ?? null;
        this.loadRequests();
      },
      error: () => {
        this.feedback = 'Failed to load users.';
      },
    });
  }

  onUserChange(): void {
    if (this.requesterId !== null) {
      this.session.setCurrentUserId(this.requesterId);
      this.loadRequests();
    }
  }

  loadRequests(): void {
    if (!this.requesterId) {
      return;
    }

    this.api.getAdminGroupRequests(this.requesterId).subscribe({
      next: (requests) => {
        this.requests = requests;
        this.feedback = '';
      },
      error: (error) => {
        this.requests = [];
        this.feedback = error?.error?.message || 'Failed to load pending requests.';
      },
    });
  }

  approve(requestId: number): void {
    if (!this.requesterId) {
      return;
    }

    this.api.approveGroupRequest(requestId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback = response.message;
        this.loadRequests();
      },
      error: (error) => {
        this.feedback = error?.error?.message || 'Approve failed.';
      },
    });
  }

  reject(requestId: number): void {
    if (!this.requesterId) {
      return;
    }

    const reason = this.rejectionReasons[requestId] || '';
    this.api.rejectGroupRequest(requestId, this.requesterId, reason).subscribe({
      next: (response) => {
        this.feedback = response.message;
        this.loadRequests();
      },
      error: (error) => {
        this.feedback = error?.error?.message || 'Reject failed.';
      },
    });
  }
}
