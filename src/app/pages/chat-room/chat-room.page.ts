import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-chat-room-page',
  standalone: true,
  template: `
    <main class="chat-shell" [style.--theme-color]="themeColor">
      <header class="topbar"><a class="wordmark" routerLink="/dashboard">Better Chat</a><span>User</span></header>
      <div class="chat-workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a class="active" routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a routerLink="/login">Logout</a></nav>
        <section class="room">
          <header class="room-heading"><h1>{{ groupName }}</h1><p># {{ channelName }}</p></header>
          <div class="messages">
            <p class="notification">You joined the room</p>
            <p *ngFor="let message of messages"><b>{{ message.author }}</b><span *ngIf="message.isAdmin" class="admin-badge">Group Admin</span><br />{{ message.text }}</p>
          </div>
          <form class="composer" (ngSubmit)="sendMessage()"><input name="message" [(ngModel)]="draftMessage" placeholder="Type a message..." /><button type="submit">Send</button></form>
        </section>
        <aside class="members"><h2>Users in this room</h2><p *ngFor="let user of users">◯ {{ user.firstName }} {{ user.isGroupAdmin ? '(Group Admin)' : '' }}</p><small>{{ users.length }} users online</small></aside>
      </div>
    </main>
  `,
  imports: [CommonModule, FormsModule, RouterLink],
  styles: [`
    .chat-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--bg-light);
      color: var(--dark);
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

    .wordmark {
      font-weight: 600;
      font-size: 16px;
      color: var(--dark);
      text-decoration: none;
    }

    .chat-workspace {
      display: grid;
      grid-template-columns: 220px 1fr 260px;
      flex: 1;
      gap: 1px;
      background: var(--grey-lighter);
    }

    .sidebar {
      background: var(--bg-white);
      border-right: 1px solid var(--grey-lighter);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      overflow-y: auto;
    }

    .sidebar a {
      padding: 8px 12px;
      border-radius: var(--radius-md);
      color: var(--charcoal);
      text-decoration: none;
      font-size: 14px;
      transition: background 160ms;
    }

    .sidebar a:hover,
    .sidebar a.active {
      background: var(--orange-soft);
      color: var(--primary-orange);
    }

    .room {
      display: flex;
      flex-direction: column;
      background: var(--bg-white);
      padding: 0;
    }

    .room-heading {
      padding: 16px 20px;
      border-bottom: 1px solid var(--grey-lighter);
      border-top: 4px solid var(--theme-color);
    }

    .room-heading h1 {
      font-size: 18px;
      font-weight: 600;
      margin: 0 0 4px 0;
      color: var(--theme-color);
    }

    .room-heading p {
      font-size: 13px;
      color: var(--grey);
      margin: 0;
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .messages p {
      font-size: 14px;
      margin: 0;
      line-height: 1.4;
    }

    .notification {
      color: var(--grey);
      font-style: italic;
      font-size: 13px;
    }

    .admin-badge {
      display: inline-block;
      border: 1px solid var(--primary-orange);
      color: var(--primary-orange);
      padding: 2px 6px;
      font-size: 11px;
      border-radius: var(--radius-sm);
      margin-left: 8px;
    }

    .composer {
      display: flex;
      gap: 12px;
      padding: 16px 20px;
      border-top: 1px solid var(--grey-lighter);
      background: var(--bg-white);
    }

    .composer input {
      flex: 1;
      padding: 10px 12px;
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-md);
      font-size: 14px;
      height: 40px;
    }

    .composer input:focus {
      outline: none;
      border-color: var(--primary-orange);
      box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
    }

    .composer button {
      background: var(--primary-orange);
      color: white;
      border: none;
      border-radius: var(--radius-md);
      padding: 10px 16px;
      font-size: 14px;
      cursor: pointer;
      height: 40px;
      white-space: nowrap;
    }

    .composer button:hover {
      background: #EA580C;
    }

    .members {
      background: var(--bg-white);
      border-left: 1px solid var(--grey-lighter);
      padding: 16px;
      overflow-y: auto;
    }

    .members h2 {
      margin: 0 0 12px 0;
      font-size: 14px;
      font-weight: 600;
    }

    .members p {
      font-size: 13px;
      margin: 0 0 8px 0;
    }

    .members small {
      display: block;
      margin-top: 16px;
      font-size: 12px;
      color: var(--grey);
    }

    @media (max-width: 1024px) {
      .chat-workspace {
        grid-template-columns: 200px 1fr 220px;
      }
    }

    @media (max-width: 768px) {
      .chat-workspace {
        grid-template-columns: 1fr;
      }

      .sidebar {
        display: none;
      }

      .members {
        border-left: none;
        border-top: 1px solid var(--grey-lighter);
        order: 3;
      }
    }
  `],
})
export class ChatRoomPage implements OnInit, OnDestroy {
  groupName = 'Loading group...';
  channelName = 'Loading channel...';
  themeColor = '#F97316';
  private presenceTimer: ReturnType<typeof setInterval> | null = null;
  private lastUserIds: number[] = [];
  users: { firstName: string; isGroupAdmin: boolean }[] = [];
  messages: { author: string; text: string; isAdmin: boolean }[] = [];
  draftMessage = '';

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, private readonly changeDetector: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const pathParts = window.location.pathname.split('/');
      const groupId = Number(params.get('groupId') || pathParts[2]);
      const channelId = Number(params.get('channelId') || pathParts[3]);
      const storedUser = localStorage.getItem('currentUser');
      const requesterId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : 0;
      if (!groupId || !channelId || !requesterId) return;
      const refreshPresence = (announceChanges = false) => this.api.getChannelDetails(groupId, channelId, requesterId).subscribe({
        next: (channel) => {
          const userIds = channel.users.map((user) => user.id).sort((a, b) => a - b);
          const joined = userIds.filter((id) => !this.lastUserIds.includes(id));
          const left = this.lastUserIds.filter((id) => !userIds.includes(id));
          this.groupName = channel.groupName;
          this.channelName = channel.name;
          this.themeColor = channel.themeColor || '#F97316';
          this.users = channel.users;
          if (!this.lastUserIds.length) {
            this.messages = [{ author: 'System', text: `You joined ${channel.name}. ${channel.users.length} users are currently in this room.`, isAdmin: false }];
          } else if (announceChanges && (joined.length || left.length)) {
            const changes = [joined.length ? `${joined.length} user${joined.length === 1 ? '' : 's'} joined.` : '', left.length ? `${left.length} user${left.length === 1 ? '' : 's'} left.` : ''].filter(Boolean).join(' ');
            this.messages = [...this.messages, { author: 'System', text: changes, isAdmin: false }];
          }
          this.lastUserIds = userIds;
          this.changeDetector.markForCheck();
        },
        error: () => { this.groupName = 'This group is unavailable'; this.channelName = 'Access denied'; this.users = []; this.changeDetector.markForCheck(); },
      });
      refreshPresence();
      this.presenceTimer = setInterval(() => refreshPresence(true), 5000);
    });
  }

  ngOnDestroy(): void {
    if (this.presenceTimer) clearInterval(this.presenceTimer);
  }

  sendMessage(): void {
    const text = this.draftMessage.trim();
    const storedUser = localStorage.getItem('currentUser');
    if (!text || !storedUser) return;
    const user = JSON.parse(storedUser) as { firstName: string; role?: string };
    this.messages = [...this.messages, { author: user.firstName, text, isAdmin: user.role === 'groupAdmin' }];
    this.draftMessage = '';
  }
}

