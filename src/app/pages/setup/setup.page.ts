import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { SessionService } from '../../services/session.service';

@Component({
  selector: 'app-setup-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="setup-page">
      <section class="setup-panel">
        <div class="setup-card">
          <div class="setup-header">
            <p class="eyebrow">Better Chat</p>
            <h1>First-Time Setup</h1>
            <p class="subtitle">Create the initial Super Admin to start Better Chat.</p>
            <p class="setup-note">This setup is only available before the first Super Admin has been created.</p>
          </div>

          <form class="setup-form" (ngSubmit)="submit()">
            <div class="form-group">
              <label for="name">Full name</label>
              <input id="name" name="name" type="text" [(ngModel)]="name" placeholder="Jane Admin" maxlength="120" required />
            </div>

            <div class="form-group">
              <label for="email">Email</label>
              <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="admin@example.com" maxlength="254" required />
            </div>

            <div class="form-group">
              <label for="dateOfBirth">Date of birth</label>
              <input id="dateOfBirth" name="dateOfBirth" type="date" [(ngModel)]="dateOfBirth" required />
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="Minimum 8 characters" minlength="8" maxlength="128" required />
            </div>

            <div class="form-group">
              <label for="confirmPassword">Confirm password</label>
              <input id="confirmPassword" name="confirmPassword" type="password" [(ngModel)]="confirmPassword" placeholder="Repeat your password" minlength="8" maxlength="128" required />
            </div>

            <button type="submit" class="btn-submit" [disabled]="isSubmitting()">
              {{ isSubmitting() ? 'Creating...' : 'Create Super Admin' }}
            </button>

            <div *ngIf="errorMessage()" class="alert alert-error">{{ errorMessage() }}</div>
            <div *ngIf="successMessage()" class="alert alert-success">{{ successMessage() }}</div>
          </form>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }

      .setup-page {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, rgba(249, 115, 22, 0.06), rgba(255, 255, 255, 0.98));
        padding: 32px 24px;
      }

      .setup-panel {
        width: 100%;
        max-width: 480px;
      }

      .setup-card {
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 18px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
        padding: 32px 28px;
      }

      .setup-header {
        margin-bottom: 24px;
      }

      .eyebrow {
        margin: 0 0 8px;
        color: #f97316;
        font-size: 12px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        font-weight: 700;
      }

      .setup-header h1 {
        margin: 0 0 10px;
        font-size: 32px;
        line-height: 1.2;
        color: #0f172a;
      }

      .subtitle {
        margin: 0;
        color: #475569;
        font-size: 15px;
      }

      .setup-note {
        margin: 8px 0 0;
        color: #64748b;
        font-size: 13px;
        line-height: 1.5;
      }

      .setup-form {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .form-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .form-group label {
        font-size: 14px;
        font-weight: 600;
        color: #0f172a;
      }

      .form-group input {
        border: 1px solid #d7dce3;
        border-radius: 12px;
        padding: 12px 14px;
        font-size: 14px;
        background: white;
      }

      .form-group input:focus {
        outline: none;
        border-color: #f97316;
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.12);
      }

      .btn-submit {
        border: none;
        border-radius: 12px;
        padding: 14px 16px;
        font-size: 15px;
        font-weight: 700;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: white;
        cursor: pointer;
        transition: opacity 180ms ease;
      }

      .btn-submit:disabled {
        opacity: 0.7;
        cursor: wait;
      }

      .alert {
        padding: 12px 14px;
        border-radius: 10px;
        font-size: 14px;
      }

      .alert-error {
        background: #fff1f2;
        color: #9f1239;
      }

      .alert-success {
        background: #ecfdf5;
        color: #166534;
      }
    `,
  ],
})
export class SetupPage {
  name = '';
  email = '';
  dateOfBirth = '';
  password = '';
  confirmPassword = '';
  errorMessage = signal('');
  successMessage = signal('');
  isSubmitting = signal(false);

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    if (this.session.getCurrentUser()) {
      void this.router.navigate(['/dashboard']);
      return;
    }

    this.api.getSetupStatus().subscribe({
      next: ({ setupRequired }) => {
        if (!setupRequired) {
          void this.router.navigate(['/login']);
        }
      },
      error: () => {
        this.errorMessage.set('Unable to verify setup status right now.');
      },
    });
  }

  submit(): void {
    this.errorMessage.set('');
    this.successMessage.set('');

    const safeName = this.name.trim();
    const safeEmail = this.email.trim().toLowerCase();
    const safeDateOfBirth = this.dateOfBirth.trim();

    if (!safeName || !safeEmail || !safeDateOfBirth || !this.password || !this.confirmPassword) {
      this.errorMessage.set('Please complete all fields.');
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage.set('Passwords do not match.');
      return;
    }

    if (this.password.length < 8 || this.password.length > 128) {
      this.errorMessage.set('Password must be between 8 and 128 characters.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(safeEmail)) {
      this.errorMessage.set('Please enter a valid email address.');
      return;
    }

    const date = new Date(`${safeDateOfBirth}T00:00:00`);
    const today = new Date();
    const age = today.getFullYear() - date.getFullYear() - ((today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) ? 1 : 0);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(safeDateOfBirth) || Number.isNaN(date.getTime()) || date > today || age < 1 || age > 120) {
      this.errorMessage.set('Date of birth must describe an age between 1 and 120.');
      return;
    }

    this.isSubmitting.set(true);
    this.api.createFirstSuperAdmin({ name: safeName, email: safeEmail, dateOfBirth: safeDateOfBirth, password: this.password }).subscribe({
      next: () => {
        this.successMessage.set('Super Admin created. Redirecting to login...');
        this.isSubmitting.set(false);
        setTimeout(() => void this.router.navigate(['/login']), 1200);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(error?.error?.message || 'Initial setup failed.');
      },
    });
  }
}
