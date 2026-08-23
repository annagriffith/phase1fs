import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
    template: `
      <main class="profile-page">
        <header><a routerLink="/dashboard">Better Chat</a><a routerLink="/dashboard">Back to dashboard</a></header>
        <section class="profile-card">
          <h1>My Profile</h1>
          <p *ngIf="message" class="message">{{ message }}</p>
          <p *ngIf="loading">Loading profile...</p>
          <label>Email address</label><input [value]="email" disabled />
          <label for="firstName">First name</label><input id="firstName" [(ngModel)]="firstName" [disabled]="loading" />
          <label for="lastName">Last name</label><input id="lastName" [(ngModel)]="lastName" [disabled]="loading" />
          <label for="age">Age</label><input id="age" type="number" [(ngModel)]="age" [disabled]="loading" />
          <label for="password">New password</label><input id="password" type="password" [(ngModel)]="password" placeholder="Leave blank to keep current password" />
          <button type="button" (click)="save()">Save profile</button>
        </section>
      </main>
    `,
    styles: [`
      .profile-page { min-height:100vh; color:#17202a; background:#f4f7f9; }
      header { height:64px; display:flex; justify-content:space-between; align-items:center; padding:0 4%; border-bottom:1px solid #dfe5ea; background:#ffffff; }
      header a { color:inherit; text-decoration:none; }
      .profile-card { width:min(92%,620px); margin:2.5rem auto; padding:2rem; display:flex; flex-direction:column; gap:.55rem; border:1px solid #dfe5ea; border-radius:16px; background:#ffffff; box-shadow:0 14px 35px rgba(23,32,42,.07); }
      h1 { margin:0 0 1rem; } label { margin-top:.35rem; font-size:.85rem; }
      input { padding:.8rem; border:1px solid #d4dce4; border-radius:8px; font:inherit; } button { margin-top:1rem; padding:.85rem; border:0; border-radius:8px; background:#2563eb; color:#fff; font:inherit; }
      .message { color:#276749; }
    `],
})
export class ProfilePage implements OnInit {
  userId = 0; email = ''; firstName = ''; lastName = ''; age = 0; password = ''; message = '';
  loading = false;
  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}
  ngOnInit(): void {
    const stored = localStorage.getItem('currentUser');
    this.userId = stored ? Number((JSON.parse(stored) as { id: number }).id) : 0;
    if (!this.userId) return;
    this.loading = true;
    this.api.getProfile(this.userId).subscribe({
      next: (user) => { this.email = user.email; this.firstName = user.firstName; this.lastName = user.lastName; this.age = user.age; this.loading = false; this.changeDetector.markForCheck(); },
      error: () => { this.message = 'Unable to load your private profile.'; this.loading = false; this.changeDetector.markForCheck(); },
    });
  }
  save(): void {
    const payload = { firstName: this.firstName, lastName: this.lastName, age: Number(this.age), ...(this.password ? { password: this.password } : {}) };
    this.api.updateProfile(this.userId, payload).subscribe({ next: (user) => { this.email = user.email; this.password = ''; this.message = 'Profile updated.'; localStorage.setItem('currentUser', JSON.stringify(user)); this.changeDetector.markForCheck(); }, error: (error) => { this.message = error?.error?.message || 'Profile update failed.'; this.changeDetector.markForCheck(); } });
  }
}
