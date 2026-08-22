import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../services/api.service';
import { SessionService } from '../services/session.service';
import { Group } from '../models/group';
import { AppRequest } from '../models/request';
import { User } from '../models/user';

type DashboardView = 'discover' | 'myGroups' | 'myRequests';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="page">
      <h1>User Dashboard</h1>

      <p *ngIf="loggedInUser" class="welcome-message">Welcome, {{ loggedInUser.firstName }}</p>
      <button type="button" (click)="logout()">Logout</button>

      <section class="card">
        <label for="userSelect">Current User</label>
        <select id="userSelect" [(ngModel)]="selectedUserId" (ngModelChange)="onUserChange()">
          <option *ngFor="let user of users" [ngValue]="user.id">
            {{ user.firstName }} {{ user.lastName }} ({{ user.role }})
          </option>
        </select>
      </section>

      <section class="actions">
        <button (click)="activeView = 'discover'; loadDiscover()">Discover Groups</button>
        <button (click)="activeView = 'myGroups'; loadMyGroups()">My Groups</button>
        <button (click)="activeView = 'myRequests'; loadMyRequests()">My Requests</button>
        <a routerLink="/groups">Groups</a>
        <a routerLink="/profile">Profile</a>
        <a routerLink="/request-group">Request New Group</a>
        <a *ngIf="loggedInUser?.role === 'groupAdmin'" routerLink="/group-admin">
          Group Administration
        </a>
        <a *ngIf="loggedInUser?.role === 'superAdmin'" routerLink="/super-admin">
          Super Administration
        </a>
        <a *ngIf="loggedInUser?.role === 'superAdmin'" routerLink="/admin/group-requests">
          Manage Group Requests
        </a>
      </section>

      <p *ngIf="message" class="message">{{ message }}</p>

      <section *ngIf="activeView === 'discover'" class="card">
        <h2>Discover Groups</h2>
        <div *ngFor="let group of groups" class="group-card">
          <h3>{{ group.name }}</h3>
          <p>{{ group.description }}</p>
          <p>Minimum Age: {{ group.minimumAge }}</p>
          <p>Theme: {{ group.themeColor }}</p>
          <button (click)="requestJoin(group.id)">Request to Join</button>
          <a
            *ngIf="currentUser && group.adminIds.includes(currentUser.id)"
            [routerLink]="['/group-admin', group.id]"
          >
            Manage Group
          </a>
        </div>
      </section>

      <section *ngIf="activeView === 'myGroups'" class="card">
        <h2>My Groups</h2>
        <div *ngIf="myGroups.length === 0">No group memberships yet.</div>
        <div *ngFor="let group of myGroups" class="group-card">
          <h3>{{ group.name }}</h3>
          <p>{{ group.description }}</p>
          <a
            *ngIf="currentUser && group.adminIds.includes(currentUser.id)"
            [routerLink]="['/group-admin', group.id]"
          >
            Manage Group
          </a>
        </div>
      </section>

      <section *ngIf="activeView === 'myRequests'" class="card">
        <h2>My Requests</h2>
        <div *ngIf="myRequests.length === 0">No requests submitted yet.</div>
        <div *ngFor="let request of myRequests" class="request-card">
          <p>Type: {{ request.type }}</p>
          <p>Status: {{ request.status }}</p>
          <p *ngIf="request.groupId">Group ID: {{ request.groupId }}</p>
          <p *ngIf="request.proposedName">Requested Group: {{ request.proposedName }}</p>
          <p *ngIf="request.rejectionReason">Reason: {{ request.rejectionReason }}</p>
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
        padding: 1rem;
        margin-bottom: 1rem;
        border-radius: 8px;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .actions a,
      .actions button {
        padding: 0.4rem 0.75rem;
      }
      .group-card,
      .request-card {
        border-top: 1px solid #e6e6e6;
        padding-top: 0.75rem;
        margin-top: 0.75rem;
      }
      .message {
        color: #1f2937;
      }
      .welcome-message {
        color: #1f2937;
        font-weight: 600;
      }
      select {
        margin-left: 0.75rem;
      }
    `,
  ],
})
export class DashboardPage implements OnInit {
  users: User[] = [];
  groups: Group[] = [];
  myGroups: Group[] = [];
  myRequests: AppRequest[] = [];
  selectedUserId: number | null = null;
  currentUser: User | null = null;
  loggedInUser: Omit<User, 'password'> | null = null;
  activeView: DashboardView = 'discover';
  message = '';

  constructor(
    private readonly api: ApiService,
    private readonly session: SessionService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    if (storedUser) {
      try {
        this.loggedInUser = JSON.parse(storedUser) as Omit<User, 'password'>;
      } catch {
        this.loggedInUser = null;
      }
    }

    this.api.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.selectedUserId = this.session.getCurrentUserId() ?? users[0]?.id ?? null;
        this.updateCurrentUser();
        this.loadDiscover();
        this.loadMyGroups();
        this.loadMyRequests();
      },
      error: () => {
        this.message = 'Failed to load users.';
      },
    });
  }

  onUserChange(): void {
    if (this.selectedUserId !== null) {
      this.session.setCurrentUserId(this.selectedUserId);
    }
    this.updateCurrentUser();
    this.loadMyGroups();
    this.loadMyRequests();
  }

  loadDiscover(): void {
    this.api.getGroups().subscribe({
      next: (groups) => {
        this.groups = groups;
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }

  loadMyGroups(): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.getMyGroups(this.selectedUserId).subscribe({
      next: (groups) => {
        this.myGroups = groups;
      },
      error: () => {
        this.message = 'Failed to load your groups.';
      },
    });
  }

  loadMyRequests(): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.getUserRequests(this.selectedUserId).subscribe({
      next: (requests) => {
        this.myRequests = requests;
      },
      error: () => {
        this.message = 'Failed to load your requests.';
      },
    });
  }

  requestJoin(groupId: number): void {
    if (!this.selectedUserId) {
      return;
    }

    this.api.createJoinRequest(groupId, this.selectedUserId).subscribe({
      next: () => {
        this.message = 'Join request submitted.';
        this.loadMyRequests();
      },
      error: (error) => {
        this.message = error?.error?.message || 'Join request failed.';
        this.loadMyRequests();
      },
    });
  }

  logout(): void {
    localStorage.removeItem('currentUser');
    void this.router.navigate(['/login']);
  }

  private updateCurrentUser(): void {
    this.currentUser = this.users.find((user) => user.id === this.selectedUserId) ?? null;
  }
}
