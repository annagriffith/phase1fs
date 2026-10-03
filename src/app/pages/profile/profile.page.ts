import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuthenticatedShellComponent } from '../../authenticated-shell.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, AuthenticatedShellComponent],
    template: `
      <app-authenticated-shell>
      <main class="profile-page">
        <section class="profile-container">
          <div class="profile-card card">
            <div class="page-header">
              <h1>My Profile</h1>
              <p class="page-subtitle">Manage your account details</p>
            </div>
            <div class="profile-header">
                <img *ngIf="profileImageUrl" class="profile-avatar" [src]="imageUrl(profileImageUrl)" alt="Profile image" />
                <div *ngIf="!profileImageUrl" class="profile-avatar">{{ email()?.charAt(0).toUpperCase() || 'U' }}</div>
              <h2>{{ firstName }} {{ lastName }}</h2>
            </div>

            <form class="profile-form" (ngSubmit)="save()">
              <div class="form-group">
                <label for="email">Email Address</label>
                <input id="email" type="email" [value]="email()" disabled />
                <small>Your email address cannot be changed</small>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="firstName">First Name</label>
                  <input id="firstName" type="text" [(ngModel)]="firstName" name="firstName" maxlength="80" required />
                </div>
                <div class="form-group">
                  <label for="lastName">Last Name</label>
                  <input id="lastName" type="text" [(ngModel)]="lastName" name="lastName" maxlength="80" required />
                </div>
              </div>

              <div class="form-group">
                <label for="dateOfBirth">Date of birth</label>
                <input id="dateOfBirth" type="date" [(ngModel)]="dateOfBirth" name="dateOfBirth" required />
              </div>

              <div class="form-group">
                <label for="password">New Password</label>
                <input id="password" type="password" [(ngModel)]="password" name="password" minlength="8" maxlength="128" placeholder="Leave blank to keep current password" />
              </div>

              <div class="form-group">
                <label for="profile-image">Profile image</label>
                <input id="profile-image" type="file" accept="image/jpeg,image/png,image/gif,image/webp" (change)="selectProfileImage($event)" />
                <small>JPEG, PNG, GIF or WebP, maximum 5 MB.</small>
              </div>

              <div *ngIf="message()" [ngClass]="{'alert': true, 'alert-success': message().includes('updated'), 'alert-error': message().includes('failed')}">
                {{ message() }}
              </div>

              <button type="submit" class="btn-primary">Save Changes</button>
            </form>
          </div>
        </section>
      </main>
      </app-authenticated-shell>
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
        object-fit: cover;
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
  userId = 0; email = signal(''); profileImageUrl = ''; firstName = ''; lastName = ''; dateOfBirth = ''; password = ''; message = signal('');
  loading = signal(false);
  constructor(private readonly api: ApiService) {}
  ngOnInit(): void {
    const stored = localStorage.getItem('currentUser');
    this.userId = stored ? Number((JSON.parse(stored) as { id: number }).id) : 0;
    if (!this.userId) return;
    this.loading.set(true);
    this.api.getProfile(this.userId).subscribe({
      next: (user) => { this.email.set(user.email); this.profileImageUrl = user.profileImageUrl || ''; this.firstName = user.firstName; this.lastName = user.lastName; this.dateOfBirth = user.dateOfBirth || ''; this.loading.set(false); },
      error: () => { this.message.set('Unable to load your private profile.'); this.loading.set(false); },
    });
  }
  save(): void {
    const firstName = this.firstName.trim();
    const lastName = this.lastName.trim();
    if (!firstName || !lastName || !this.isValidDateOfBirth(this.dateOfBirth)) {
      this.message.set('Enter a valid name and date of birth.');
      return;
    }
    if (this.password && (this.password.length < 8 || this.password.length > 128)) {
      this.message.set('Password must be between 8 and 128 characters.');
      return;
    }
    const payload = { firstName, lastName, dateOfBirth: this.dateOfBirth, ...(this.password ? { password: this.password } : {}) };
    this.api.updateProfile(this.userId, payload).subscribe({ next: (user) => { this.email.set(user.email); this.profileImageUrl = user.profileImageUrl || ''; this.dateOfBirth = user.dateOfBirth || this.dateOfBirth; this.password = ''; this.message.set('Profile updated.'); localStorage.setItem('currentUser', JSON.stringify(user)); }, error: (error) => { this.message.set(error?.error?.message || 'Profile update failed.'); } });
  }

  private isValidDateOfBirth(value: string): boolean {
    const date = new Date(`${value}T00:00:00`);
    const today = new Date();
    const age = today.getFullYear() - date.getFullYear() - ((today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) ? 1 : 0);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date <= today && age >= 1 && age <= 120;
  }

  selectProfileImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
      this.message.set('Only JPEG, PNG, GIF and WebP images are supported.');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.message.set('Image must be smaller than 5 MB.');
      input.value = '';
      return;
    }
    this.api.uploadProfileImage(this.userId, file).subscribe({
      next: (response) => { this.profileImageUrl = response.profileImageUrl; this.message.set('Profile image updated.'); },
      error: (error) => { this.message.set(error?.error?.message || 'Profile image upload failed.'); },
    });
  }

  imageUrl(url: string): string {
    if (url.startsWith('http')) return url;
    const apiPort = typeof window !== 'undefined' && window.location.port === '4201' ? 3100 : 3000;
    return `http://localhost:${apiPort}${url}`;
  }
}
