import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Group } from '../../models/group';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="groups-shell">
      <header class="topbar"><a routerLink="/dashboard">BetterCampus</a><div class="account-tools"><span class="bell">&#x25CB;</span><span class="avatar">U</span><span>User</span></div></header>
      <div class="workspace">
        <nav class="sidebar"><a routerLink="/dashboard">Dashboard</a><a class="active" routerLink="/groups">Groups</a><a routerLink="/dashboard">Requests</a><a routerLink="/profile">Profile</a><a routerLink="/login">Logout</a></nav>
        <section class="groups-content">
          <div class="search-row"><input aria-label="Search groups" placeholder="Search groups" /><a routerLink="/request-group">Request a group</a></div>
          <p *ngIf="message" class="message">{{ message }}</p>
          <div class="group-list">
            <article *ngFor="let group of myGroups.concat(availableGroups)" class="group-card">
              <div class="group-image" aria-hidden="true"></div><div><h2>{{ group.name }}</h2><p>{{ group.description }}</p><small>Minimum age: {{ group.minimumAge }}</small></div><a [routerLink]="['/group-admin', group.id]">View</a>
            </article>
          </div>
          <p *ngIf="myGroups.length === 0 && availableGroups.length === 0">No groups are available.</p>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      .groups-shell { min-height: 100vh; color: #111; }
      .topbar { height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 3.2%; border: 1px solid #222; box-sizing: border-box; }
      .topbar > a { color: inherit; text-decoration: none; font-size: 1.25rem; font-weight: 600; }
      .account-tools { display: flex; align-items: center; gap: .7rem; }
      .bell { font-size: 1.7rem; }
      .avatar { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid #222; border-radius: 50%; }
      .workspace { display: grid; grid-template-columns: 185px 1fr; min-height: calc(100vh - 60px); }
      .sidebar { display: flex; flex-direction: column; gap: .25rem; padding: 1rem .5rem; border: 1px solid #222; border-top: 0; }
      .sidebar a { padding: .8rem 1rem; color: inherit; text-decoration: none; }
      .sidebar a.active, .sidebar a:hover { background: #e8e8e8; }
      .groups-content { padding: 2rem 4%; }
      .search-row { display: flex; gap: 1rem; margin-bottom: 1.25rem; }
      .search-row input { flex: 1; padding: .8rem 1rem; border: 1px solid #999; font: inherit; }
      .search-row a { padding: .8rem 1rem; border: 1px solid #777; color: inherit; text-decoration: none; }
      .group-list { display: grid; gap: .75rem; }
      .group-card { display: grid; grid-template-columns: 56px 1fr auto; align-items: center; gap: 1rem; min-height: 90px; padding: .8rem; border: 1px solid #777; box-sizing: border-box; }
      .group-image { width: 54px; height: 54px; border: 1px solid #777; background: linear-gradient(45deg, transparent 48%, #999 49%, transparent 51%), linear-gradient(-45deg, transparent 48%, #999 49%, transparent 51%); }
      .group-card h2 { margin: 0 0 .3rem; font-size: 1rem; }
      .group-card p { margin: 0 0 .45rem; font-size: .8rem; }
      .group-card small { font-size: .7rem; }
      .group-card a { padding: .55rem 1rem; border: 1px solid #777; color: inherit; text-decoration: none; font-size: .8rem; }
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

  constructor(
    private readonly api: ApiService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;

    if (!currentUser) {
      this.message = 'Unable to identify the current user.';
      return;
    }

    this.api.getGroups().subscribe({
      next: (groups) => {
        this.myGroups = groups.filter((group) => group.memberIds.includes(currentUser.id));
        this.availableGroups = groups.filter((group) => !group.memberIds.includes(currentUser.id));
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }
}
