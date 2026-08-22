import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Group } from '../models/group';
import { User } from '../models/user';
import { ApiService } from '../services/api.service';
import { SessionService } from '../services/session.service';

interface GroupMember extends User {
  isGroupAdmin: boolean;
}

@Component({
  selector: 'app-group-admin-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="page">
      <h1>Group Administration</h1>
      <a routerLink="/dashboard">Back to Dashboard</a>

      <section class="card">
        <label for="userSelect">Current User</label>
        <select id="userSelect" [(ngModel)]="requesterId" (ngModelChange)="onUserChange()">
          <option *ngFor="let user of users" [ngValue]="user.id">
            {{ user.firstName }} {{ user.lastName }} ({{ user.role }})
          </option>
        </select>
      </section>

      <p *ngIf="feedback" class="feedback">{{ feedback }}</p>

      <section class="card" *ngIf="group">
        <h2>{{ group.name }}</h2>

        <div class="form-row">
          <label>Group Name</label>
          <input [(ngModel)]="group.name" />
        </div>

        <div class="form-row">
          <label>Description</label>
          <textarea [(ngModel)]="group.description"></textarea>
        </div>

        <div class="form-row">
          <label>Theme Colour</label>
          <input [(ngModel)]="group.themeColor" />
        </div>

        <div class="form-row">
          <label>Minimum Age</label>
          <input type="number" [(ngModel)]="group.minimumAge" />
        </div>

        <button (click)="saveGroup()">Save Group Details</button>
      </section>

      <section class="card" *ngIf="group">
        <h2>Members</h2>
        <div *ngFor="let member of members" class="member-row">
          <span>
            {{ member.firstName }} {{ member.lastName }} (ID: {{ member.id }})
            <strong *ngIf="member.isGroupAdmin">- Admin</strong>
          </span>

          <div class="member-actions">
            <button
              *ngIf="!member.isGroupAdmin"
              (click)="promote(member.id)"
            >
              Promote to Admin
            </button>
            <button
              *ngIf="member.isGroupAdmin"
              (click)="demote(member.id)"
            >
              Demote Admin
            </button>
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
      .form-row {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin: 0.75rem 0;
      }
      .member-row {
        border-top: 1px solid #ececec;
        padding-top: 0.75rem;
        margin-top: 0.75rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .member-actions {
        display: flex;
        gap: 0.5rem;
      }
      .feedback {
        margin-top: 1rem;
      }
    `,
  ],
})
export class GroupAdminPage implements OnInit {
  users: User[] = [];
  requesterId: number | null = null;
  groupId: number = 0;
  group: Group | null = null;
  members: GroupMember[] = [];
  feedback = '';

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    const groupId = Number(this.route.snapshot.paramMap.get('groupId'));
    this.groupId = Number.isInteger(groupId) ? groupId : 0;

    this.api.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.requesterId = this.session.getCurrentUserId() ?? users[0]?.id ?? null;
        this.loadGroup();
      },
      error: () => {
        this.feedback = 'Failed to load users.';
      },
    });
  }

  onUserChange(): void {
    if (this.requesterId !== null) {
      this.session.setCurrentUserId(this.requesterId);
      this.loadGroup();
    }
  }

  loadGroup(): void {
    if (!this.requesterId || !this.groupId) {
      return;
    }

    this.api.getGroupDetails(this.groupId, this.requesterId).subscribe({
      next: (group) => {
        this.group = {
          id: group.id,
          name: group.name,
          description: group.description,
          minimumAge: group.minimumAge,
          themeColor: group.themeColor,
                memberIds: group.memberIds,
                adminIds: group.adminIds,
                channelIds: group.channelIds || [],
          bannedUserIds: group.bannedUserIds,
        };
        this.members = group.members as GroupMember[];
        this.feedback = '';
      },
      error: (error) => {
        this.group = null;
        this.members = [];
        this.feedback = error?.error?.message || 'Failed to load group.';
      },
    });
  }

  saveGroup(): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    this.api
      .updateGroup(this.group.id, this.requesterId, {
        name: this.group.name,
        description: this.group.description,
        themeColor: this.group.themeColor,
        minimumAge: Number(this.group.minimumAge),
      })
      .subscribe({
        next: (response) => {
          const removed = response.removedMemberIds?.length
            ? ` Removed members due to age rule: ${response.removedMemberIds.join(', ')}.`
            : '';
          this.feedback = `${response.message}${removed}`;
          this.loadGroup();
        },
        error: (error) => {
          this.feedback = error?.error?.message || 'Failed to update group.';
        },
      });
  }

  promote(userId: number): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    this.api.promoteAdmin(this.group.id, userId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback = response.message;
        this.loadGroup();
      },
      error: (error) => {
        this.feedback = error?.error?.message || 'Promote failed.';
      },
    });
  }

  demote(userId: number): void {
    if (!this.requesterId || !this.group) {
      return;
    }

    this.api.demoteAdmin(this.group.id, userId, this.requesterId).subscribe({
      next: (response) => {
        this.feedback = response.message;
        this.loadGroup();
      },
      error: (error) => {
        this.feedback = error?.error?.message || 'Demote failed.';
      },
    });
  }
}
