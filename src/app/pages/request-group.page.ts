import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';

@Component({
  selector: 'app-request-group-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="request-shell">
      <header class="topbar"><a routerLink="/dashboard">Better Chat</a><span>{{ currentUserName }}</span></header>
      <div class="workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a href="#" (click)="$event.preventDefault(); logout()">Logout</a></nav>
        <section class="content">
          <div class="form-container">
            <h1>Request New Group</h1>
            <p>Submit this request for Super Admin review.</p>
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
          </div>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .request-shell {
        display: flex;
        flex-direction: column;
        min-height: 100vh;
        background: var(--bg-light);
      }

      .topbar {
        height: var(--header-height);
        background: var(--bg-white);
        border-bottom: 1px solid var(--grey-lighter);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 var(--content-padding);
      }

      .topbar a {
        color: var(--dark);
        text-decoration: none;
        font-weight: 500;
      }

      .workspace {
        display: grid;
        grid-template-columns: var(--sidebar-width) 1fr;
        flex: 1;
      }

      .sidebar {
        background: var(--bg-white);
        border-right: 1px solid var(--grey-lighter);
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .sidebar a {
        padding: 8px 12px;
        border-radius: var(--radius-md);
        color: var(--charcoal);
        text-decoration: none;
        font-size: 14px;
        transition: background 160ms;
      }

      .sidebar a:hover {
        background: var(--bg-light);
      }

      .content {
        padding: 32px;
        display: flex;
        justify-content: flex-start;
      }

      .content h1 {
        font-size: 24px;
        font-weight: 600;
        margin: 0 0 8px 0;
      }

      .content > p {
        font-size: 14px;
        color: var(--grey);
        margin: 0 0 24px 0;
      }

      .form-container {
        width: 100%;
        max-width: 600px;
        margin: 0 auto;
      }

      .form-row {
        margin: 20px 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      label {
        font-size: 14px;
        font-weight: 500;
        color: var(--dark);
      }

      input,
      textarea {
        padding: 12px 14px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        font-size: 14px;
        font-family: inherit;
        background: var(--bg-white);
      }

      input:focus,
      textarea:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      textarea {
        min-height: 120px;
        resize: vertical;
      }

      button {
        margin-top: 24px;
        padding: 12px 16px;
        background: var(--primary-orange);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        height: 44px;
      }

      button:hover {
        background: #EA580C;
      }

      @media (max-width: 768px) {
        .workspace {
          grid-template-columns: 1fr;
        }

        .sidebar {
          display: none;
        }

        .content {
          padding: 24px;
        }
      }
    `,
  ],
})
export class RequestGroupPage implements OnInit {
  requesterId: number | null = null;
  currentUserName = 'User';
  proposedName = '';
  description = '';
  minimumAge = 18;
  themeColor = '#2563eb';
  message = '';
  feedback = '';

  constructor(
    private readonly api: ApiService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number; firstName?: string }) : null;
    this.requesterId = currentUser?.id ?? null;
    this.currentUserName = currentUser?.firstName || 'User';
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    void this.api;
    window.location.href = '/login';
  }

  submit(): void {
    if (!this.requesterId) {
      this.feedback = 'Please log in before submitting a group request.';
      return;
    }

      this.api
      .submitGroupRequest(this.requesterId, {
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
          void this.router.navigate(['/dashboard']);
        },
        error: (error) => {
          this.feedback = error?.error?.message || 'Failed to submit group request.';
        },
      });
  }
}
