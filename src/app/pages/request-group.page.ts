import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';
import { SessionService } from '../services/session.service';
import { User } from '../models/user';

@Component({
  selector: 'app-request-group-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="page">
      <h1>Request New Group</h1>
      <a routerLink="/dashboard">Back to Dashboard</a>

      <section class="card">
        <label for="userSelect">Requesting User</label>
        <select id="userSelect" [(ngModel)]="requesterId" (ngModelChange)="onUserChange()">
          <option *ngFor="let user of users" [ngValue]="user.id">
            {{ user.firstName }} {{ user.lastName }} ({{ user.role }})
          </option>
        </select>

        <div class="form-row">
          <label>Group Name</label>
          <input [(ngModel)]="proposedName" />
        </div>

        <div class="form-row">
          <label>Description</label>
          <textarea [(ngModel)]="description"></textarea>
        </div>

        <div class="form-row">
          <label>Minimum Age</label>
          <input type="number" [(ngModel)]="minimumAge" />
        </div>

        <div class="form-row">
          <label>Theme Colour</label>
          <input [(ngModel)]="themeColor" placeholder="#2563eb" />
        </div>

        <div class="form-row">
          <label>Message (Optional)</label>
          <textarea [(ngModel)]="message"></textarea>
        </div>

        <button (click)="submit()">Submit Group Request</button>
        <p *ngIf="feedback">{{ feedback }}</p>
      </section>
    </main>
  `,
  styles: [
    `
      .page {
        max-width: 760px;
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
      .form-row {
        margin: 0.75rem 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
    `,
  ],
})
export class RequestGroupPage implements OnInit {
  users: User[] = [];
  requesterId: number | null = null;
  proposedName = '';
  description = '';
  minimumAge = 18;
  themeColor = '#2563eb';
  message = '';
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
      },
      error: () => {
        this.feedback = 'Failed to load users.';
      },
    });
  }

  onUserChange(): void {
    if (this.requesterId !== null) {
      this.session.setCurrentUserId(this.requesterId);
    }
  }

  submit(): void {
    if (!this.requesterId) {
      this.feedback = 'Please select a requesting user.';
      return;
    }

    this.api
      .submitGroupRequest({
        requesterId: this.requesterId,
        proposedName: this.proposedName,
        description: this.description,
        minimumAge: Number(this.minimumAge),
        themeColor: this.themeColor,
        message: this.message,
      })
      .subscribe({
        next: () => {
          this.feedback = 'Group request submitted.';
          this.proposedName = '';
          this.description = '';
          this.minimumAge = 18;
          this.themeColor = '#2563eb';
          this.message = '';
        },
        error: (error) => {
          this.feedback = error?.error?.message || 'Failed to submit group request.';
        },
      });
  }
}
