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
        <header class="topbar-simple">
          <div class="topbar-back">
            <a routerLink="/dashboard">← Back to Dashboard</a>
          </div>
          <h1>My Profile</h1>
        </header>

        <section class="profile-container">
          <div class="profile-card card">
            <div class="profile-header">
              <div class="profile-avatar">{{ email?.charAt(0).toUpperCase() || 'U' }}</div>
              <h2>{{ firstName }} {{ lastName }}</h2>
            </div>

            <form class="profile-form" (ngSubmit)="save()">
              <div class="form-group">
                <label for="email">Email Address</label>
                <input id="email" type="email" [value]="email" disabled />
                <small>Your email address cannot be changed</small>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="firstName">First Name</label>
                  <input id="firstName" type="text" [(ngModel)]="firstName" name="firstName" />
                </div>
                <div class="form-group">
                  <label for="lastName">Last Name</label>
                  <input id="lastName" type="text" [(ngModel)]="lastName" name="lastName" />
                </div>
              </div>

              <div class="form-group">
                <label for="age">Age</label>
                <input id="age" type="number" [(ngModel)]="age" name="age" />
              </div>

              <div class="form-group">
                <label for="password">New Password</label>
                <input id="password" type="password" [(ngModel)]="password" name="password" placeholder="Leave blank to keep current password" />
              </div>

              <div *ngIf="message" [ngClass]="{'alert': true, 'alert-success': message.includes('updated'), 'alert-error': message.includes('failed')}">
                {{ message }}
              </div>

              <button type="submit" class="btn-primary">Save Changes</button>
            </form>
          </div>
        </section>
      </main>
    `,
    styles: [`
      .profile-page {
        min-height: 100vh;
        background: var(--bg-light);
      }

      .topbar-simple {
        background: var(--bg-white);
        border-bottom: 1px solid var(--grey-lighter);
        padding: 24px;
        display: flex;
        align-items: center;
        gap: 32px;
      }

      .topbar-back a {
        color: var(--primary-orange);
        text-decoration: none;
        font-weight: 500;
        font-size: 14px;
      }

      .topbar-back a:hover {
        text-decoration: underline;
      }

      .topbar-simple h1 {
        margin: 0;
        font-size: 24px;
        font-weight: 600;
      }

      .profile-container {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 40px 24px;
      }

      .profile-card {
        width: 100%;
        max-width: 550px;
        background: var(--bg-white);
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-lg);
        padding: 32px;
      }

      .profile-header {
        display: flex;
        align-items: center;
        gap: 20px;
        margin-bottom: 32px;
        padding-bottom: 24px;
        border-bottom: 1px solid var(--grey-lighter);
      }

      .profile-avatar {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: linear-gradient(135deg, var(--primary-orange), var(--orange-light));
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 32px;
      }

      .profile-header h2 {
        margin: 0;
        font-size: 20px;
        font-weight: 600;
      }

      .profile-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .form-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }

      .form-group label {
        font-size: 14px;
        font-weight: 500;
        color: var(--dark);
      }

      .form-group input {
        padding: 12px 14px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        font-size: 14px;
        height: 44px;
      }

      .form-group input:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      .form-group input:disabled {
        background-color: var(--bg-light);
        color: var(--grey);
      }

      .form-group small {
        font-size: 12px;
        color: var(--grey);
      }

      .btn-primary {
        background-color: var(--primary-orange);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        padding: 12px 16px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        height: 44px;
        margin-top: 8px;
      }

      .btn-primary:hover {
        background-color: #EA580C;
      }

      .alert {
        padding: 12px 14px;
        border-radius: var(--radius-md);
        font-size: 14px;
      }

      .alert-success {
        background-color: var(--success-light);
        color: #065F46;
      }

      .alert-error {
        background-color: var(--danger-light);
        color: #7F1D1D;
      }

      @media (max-width: 768px) {
        .topbar-simple {
          flex-direction: column;
          align-items: flex-start;
          gap: 16px;
        }

        .profile-card {
          padding: 24px;
        }

        .form-row {
          grid-template-columns: 1fr;
        }
      }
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
