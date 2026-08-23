import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Group } from '../../models/group';
import { Channel } from '../../models/channel';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="groups-shell">
      <header class="topbar"><a routerLink="/dashboard">Better Chat</a><div class="account-tools"><span class="bell">&#x25CB;</span><span class="avatar">U</span><span>User</span></div></header>
      <div class="workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a class="active" routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a routerLink="/login">Logout</a></nav>
        <section class="groups-content">
          <div class="search-row"><input aria-label="Search groups" [(ngModel)]="searchTerm" placeholder="Search groups" /><a routerLink="/request-group">Request a group</a></div>
          <p *ngIf="message" class="message">{{ message }}</p>
          <div class="group-list">
            <article *ngFor="let group of filteredGroups" class="group-card">
              <div class="group-image" aria-hidden="true"></div><div><h2>{{ group.name }}</h2><p>{{ group.description }}</p><small>Minimum age: {{ group.minimumAge }}</small><div *ngIf="isMember(group)"><ng-container *ngFor="let channel of channelsByGroup[group.id]"><a *ngIf="channel.memberIds.includes(currentUserId || 0)" [routerLink]="['/chat-room', group.id, channel.id]">Open {{ channel.name }}</a><button *ngIf="!channel.memberIds.includes(currentUserId || 0)" type="button" (click)="joinChannel(group.id, channel.id)">Join {{ channel.name }}</button></ng-container></div></div><div class="group-actions"><span *ngIf="isPending(group)" class="pending">Pending</span><button *ngIf="!isMember(group) && !isPending(group)" type="button" (click)="requestJoin(group.id)">Request to join</button><button *ngIf="isMember(group)" type="button" (click)="proposeChannel(group.id)">Propose channel</button></div>
            </article>
          </div>
          <p *ngIf="myGroups.length === 0 && availableGroups.length === 0">No groups are available.</p>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .groups-shell { min-height: 100vh; color: #17202a; background: #f4f7f9; }
      .topbar { height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 3.2%; border: 0; background: #ffffff; box-shadow: 0 1px 0 #dfe5ea; box-sizing: border-box; }
      .topbar > a { color: inherit; text-decoration: none; font-size: 1.25rem; font-weight: 600; }
      .account-tools { display: flex; align-items: center; gap: .7rem; }
      .bell { font-size: 1.7rem; }
      .avatar { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid #222; border-radius: 50%; }
      .workspace { display: grid; grid-template-columns: 185px 1fr; min-height: calc(100vh - 60px); }
      .sidebar { display: flex; flex-direction: column; gap: .25rem; padding: 1rem .5rem; border-right: 1px solid #dfe5ea; background: #ffffff; }
      .sidebar a { padding: .8rem 1rem; color: inherit; text-decoration: none; }
      .sidebar a.active, .sidebar a:hover { background: #e8e8e8; }
      .groups-content { padding: 2rem 4%; }
      .search-row { display: flex; gap: 1rem; margin-bottom: 1.25rem; }
      .search-row input { flex: 1; padding: .8rem 1rem; border: 1px solid #999; font: inherit; }
      .search-row a { padding: .8rem 1rem; border: 1px solid #777; color: inherit; text-decoration: none; }
      .group-list { display: grid; gap: .75rem; }
      .group-card { display: grid; grid-template-columns: 56px 1fr auto; align-items: center; gap: 1rem; min-height: 90px; padding: .8rem; border: 1px solid #dfe5ea; border-radius: 12px; background: #ffffff; box-shadow: 0 8px 20px rgba(23,32,42,.05); box-sizing: border-box; }
      .group-image { width: 54px; height: 54px; border: 0; border-radius: 10px; background: #eaf1ff; }
      .group-card h2 { margin: 0 0 .3rem; font-size: 1rem; }
      .group-card p { margin: 0 0 .45rem; font-size: .8rem; }
      .group-card small { font-size: .7rem; }
      .group-card a { padding: .55rem 1rem; border: 1px solid #777; color: inherit; text-decoration: none; font-size: .8rem; }
      .group-card button { padding: .55rem .7rem; border: 1px solid #cbd6e0; border-radius: 8px; background: #fff; color: #17202a; font: inherit; font-size: .75rem; cursor: pointer; }
      .group-card a { display:block; margin-top:.4rem; color:#111; font-size:.75rem; }
      .group-actions { display:flex; flex-direction:column; gap:.35rem; }
      .message { color: #8b1e1e; }
      @media (max-width: 700px) {
        .workspace { grid-template-columns: 1fr; }
        .sidebar { flex-direction: row; overflow-x: auto; }
        .search-row { flex-direction: column; }
      }
    `,
  ],
})
export class GroupsPage implements OnInit {
  myGroups: Group[] = [];
  availableGroups: Group[] = [];
  message = '';
  currentUserId: number | null = null;
  channelsByGroup: Record<number, Channel[]> = {};
  pendingGroupIds = new Set<number>();
  searchTerm = '';

  constructor(
    private readonly api: ApiService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;
    this.currentUserId = currentUser?.id ?? null;

    if (!currentUser) {
      this.message = 'Unable to identify the current user.';
      return;
    }

    this.api.getGroups().subscribe({
      next: (groups) => {
        this.myGroups = groups.filter((group) => group.memberIds.includes(currentUser.id));
        this.availableGroups = groups.filter((group) => !group.memberIds.includes(currentUser.id));
        this.myGroups.forEach((group) => this.api.getChannels(group.id, currentUser.id).subscribe({ next: (channels) => { this.channelsByGroup[group.id] = channels; this.changeDetector.markForCheck(); } }));
        this.api.getUserRequests(currentUser.id).subscribe({ next: (requests) => { this.pendingGroupIds = new Set(requests.filter((request) => request.type === 'joinGroup' && request.status === 'pending' && request.groupId).map((request) => request.groupId as number)); this.changeDetector.markForCheck(); } });
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }

  isMember(group: Group): boolean { return this.currentUserId !== null && group.memberIds.includes(this.currentUserId); }
  isPending(group: Group): boolean { return this.pendingGroupIds.has(group.id); }
  get filteredGroups(): Group[] {
    const term = this.searchTerm.trim().toLowerCase();
    const groups = this.myGroups.concat(this.availableGroups);
    return term ? groups.filter((group) => `${group.name} ${group.description}`.toLowerCase().includes(term)) : groups;
  }

  requestJoin(groupId: number): void {
    if (!this.currentUserId) return;
    this.api.createJoinRequest(groupId, this.currentUserId).subscribe({
      next: () => { this.message = 'Join request submitted.'; },
      error: (error) => { this.message = error?.error?.message || 'Join request failed.'; },
    });
  }

  joinChannel(groupId: number, channelId: number): void {
    if (!this.currentUserId) return;
    this.api.joinChannel(groupId, channelId, this.currentUserId).subscribe({
      next: (channel) => { this.channelsByGroup[groupId] = (this.channelsByGroup[groupId] || []).map((item) => item.id === channel.id ? channel : item); this.message = 'Joined channel.'; this.changeDetector.markForCheck(); },
      error: (error) => { this.message = error?.error?.message || 'Channel join failed.'; },
    });
  }

  proposeChannel(groupId: number): void {
    const storedUser = localStorage.getItem('currentUser');
    const user = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;
    if (!user) return;
    const name = window.prompt('Channel name') || '';
    const description = window.prompt('Channel description') || '';
    if (!name || !description) return;
    this.api.requestChannel(groupId, user.id, { name, description }).subscribe({
      next: () => { this.message = 'Channel request submitted.'; },
      error: (error) => { this.message = error?.error?.message || 'Failed to submit channel request.'; },
    });
  }
}
