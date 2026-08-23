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
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .request-shell { min-height:100vh; color:#17202a; background:#f4f7f9; }
      .topbar { height:64px; display:flex; align-items:center; justify-content:space-between; padding:0 3.2%; border-bottom:1px solid #dfe5ea; background:#ffffff; }
      .topbar a { color:inherit; text-decoration:none; font-weight:600; font-size:1.2rem; }
      .workspace { display:grid; grid-template-columns:185px 1fr; min-height:calc(100vh - 60px); }
      .sidebar { display:flex; flex-direction:column; gap:.25rem; padding:1rem .5rem; border-right:1px solid #dfe5ea; background:#ffffff; }
      .sidebar a { padding:.8rem 1rem; color:inherit; text-decoration:none; }
      .sidebar a:hover { background:#e8e8e8; }
      .content { width:min(100%,760px); padding:2.5rem 4%; }
      .content p { color:#444; }
      .form-row {
        margin: 0.75rem 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      input, textarea { padding:.8rem; border:1px solid #d4dce4; border-radius:8px; font:inherit; background:#fff; }
      button { margin-top:1rem; padding:.8rem 1rem; border:0; background:#111; color:#fff; font:inherit; cursor:pointer; }
      @media (max-width:700px) { .workspace { grid-template-columns:1fr; } .sidebar { flex-direction:row; overflow-x:auto; } .content { padding:1.5rem; } }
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
