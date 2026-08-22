import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-chat-room-page',
  standalone: true,
  template: `
    <main class="chat-shell">
      <header class="topbar"><a routerLink="/dashboard">BetterCampus</a><span>User</span></header>
      <div class="chat-workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a class="active" routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a routerLink="/login">Logout</a></nav>
        <section class="room">
          <header class="room-heading"><h1>Study Buddies</h1><p># general</p></header>
          <div class="messages">
            <p><b>Alex</b><br />Hi everyone! Has anyone started the assignment yet?</p>
            <p><b>Sam</b><br />Yes, I started the dashboard page today.</p>
            <p><b>Taylor</b><br />Nice! I am working on the group page.</p>
            <p><b>Alex</b><br />Great, thanks!</p>
          </div>
          <form class="composer"><input placeholder="Type a message..." /><button type="submit">Send</button></form>
        </section>
        <aside class="members"><h2>Users in this room</h2><p>◯ Alex</p><p>◯ Sam</p><p>◯ Taylor</p><p>◯ Jordan</p><small>4 users online</small></aside>
      </div>
    </main>
  `,
  imports: [RouterLink],
  styles: [`
    .chat-shell { min-height: 100vh; color: #111; }
    .topbar { height: 60px; display:flex; align-items:center; justify-content:space-between; padding:0 3.2%; border:1px solid #222; box-sizing:border-box; }
    .topbar a { color:inherit; text-decoration:none; font-weight:600; font-size:1.2rem; }
    .chat-workspace { display:grid; grid-template-columns:150px 1fr 180px; min-height:calc(100vh - 60px); }
    .sidebar { display:flex; flex-direction:column; gap:.25rem; padding:.8rem .4rem; border:1px solid #222; border-top:0; }
    .sidebar a { padding:.7rem .8rem; color:inherit; text-decoration:none; font-size:.85rem; }
    .sidebar a.active, .sidebar a:hover { background:#e8e8e8; }
    .room { display:flex; flex-direction:column; border-bottom:1px solid #222; }
    .room-heading { padding:1rem 1.2rem .7rem; border-bottom:1px solid #777; }
    .room-heading h1 { margin:0; font-size:1.35rem; }
    .room-heading p { margin:.35rem 0 0; font-size:.75rem; }
    .messages { flex:1; padding:1rem 1.2rem; }
    .messages p { margin:0 0 1.3rem; font-size:.75rem; line-height:1.35; }
    .composer { display:flex; gap:.7rem; padding:1rem 1.2rem; }
    .composer input { flex:1; padding:.7rem; border:1px solid #777; font:inherit; }
    .composer button { width:80px; border:0; background:#111; color:#fff; }
    .members { padding:1rem; border:1px solid #222; border-top:0; }
    .members h2 { margin:0 0 1rem; font-size:.85rem; }
    .members p { font-size:.8rem; }
    .members small { display:block; margin-top:2rem; font-size:.7rem; }
    @media (max-width:700px) { .chat-workspace { grid-template-columns:1fr; } .sidebar { flex-direction:row; overflow-x:auto; } .members { border-top:1px solid #222; } }
  `],
})
export class ChatRoomPage {}
