import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-chat-room-page',
  standalone: true,
  template: `
    <main class="chat-shell">
      <header class="topbar"><a class="wordmark" routerLink="/dashboard">Better Chat</a><span>User</span></header>
      <div class="chat-workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a class="active" routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a routerLink="/login">Logout</a></nav>
        <section class="room">
          <header class="room-heading"><h1>{{ groupName }}</h1><p># {{ channelName }}</p></header>
          <div class="messages">
            <p class="notification">You joined the room</p>
            <p *ngFor="let message of messages"><b>{{ message.author }}</b><span *ngIf="message.isAdmin" class="admin-badge">Group Admin</span><br />{{ message.text }}</p>
            <p class="notification">Room presence updates are shown here</p>
          </div>
          <form class="composer" (ngSubmit)="sendMessage()"><input name="message" [(ngModel)]="draftMessage" placeholder="Type a message..." /><button type="submit">Send</button></form>
        </section>
        <aside class="members"><h2>Users in this room</h2><p *ngFor="let user of users">◯ {{ user.firstName }} {{ user.isGroupAdmin ? '(Group Admin)' : '' }}</p><small>{{ users.length }} users online</small></aside>
      </div>
    </main>
  `,
  imports: [CommonModule, FormsModule, RouterLink],
  styles: [`
    .chat-shell { min-height: 100vh; color: #17202a; background:#f4f7f9; }
    .topbar { height: 64px; display:flex; align-items:center; justify-content:space-between; padding:0 3.2%; border-bottom:1px solid #dfe5ea; background:#fff; box-sizing:border-box; }
    .topbar a { color:inherit; text-decoration:none; font-weight:600; font-size:1.2rem; }
    .chat-workspace { display:grid; grid-template-columns:150px 1fr 180px; min-height:calc(100vh - 60px); }
    .sidebar { display:flex; flex-direction:column; gap:.25rem; padding:.8rem .4rem; border-right:1px solid #dfe5ea; background:#fff; }
    .sidebar a { padding:.7rem .8rem; color:inherit; text-decoration:none; font-size:.85rem; }
    .sidebar a.active, .sidebar a:hover { background:#e8e8e8; }
    .room { display:flex; flex-direction:column; margin:1.5rem; border:1px solid #dfe5ea; border-radius:14px; background:#fff; box-shadow:0 8px 22px rgba(23,32,42,.05); overflow:hidden; }
    .room-heading { padding:1.1rem 1.3rem .8rem; border-bottom:1px solid #edf0f3; }
    .room-heading h1 { margin:0; font-size:1.35rem; }
    .room-heading p { margin:.35rem 0 0; font-size:.75rem; }
    .messages { flex:1; padding:1rem 1.2rem; }
    .messages p { margin:0 0 1.3rem; font-size:.75rem; line-height:1.35; }
    .notification { color:#666; font-style:italic; }
    .admin-badge { border:1px solid #777; padding:.1rem .3rem; font-size:.65rem; }
    .composer { display:flex; gap:.7rem; padding:1rem 1.2rem; border-top:1px solid #edf0f3; }
    .composer input { flex:1; padding:.75rem; border:1px solid #d4dce4; border-radius:8px; font:inherit; }
    .composer button { width:80px; border:0; border-radius:8px; background:#2563eb; color:#fff; }
    .members { padding:1.2rem; border-left:1px solid #dfe5ea; background:#fff; }
    .members h2 { margin:0 0 1rem; font-size:.85rem; }
    .members p { font-size:.8rem; }
    .members small { display:block; margin-top:2rem; font-size:.7rem; }
    @media (max-width:700px) { .chat-workspace { grid-template-columns:1fr; } .sidebar { flex-direction:row; overflow-x:auto; } .members { border-top:1px solid #222; } }
  `],
})
export class ChatRoomPage implements OnInit {
  groupName = 'Loading group...';
  channelName = 'Loading channel...';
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
      this.api.getChannelDetails(groupId, channelId, requesterId).subscribe({
        next: (channel) => { this.groupName = channel.groupName; this.channelName = channel.name; this.users = channel.users; this.changeDetector.markForCheck(); },
        error: () => { this.groupName = 'This group is unavailable'; this.channelName = 'Access denied'; this.users = []; this.changeDetector.markForCheck(); },
      });
    });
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
