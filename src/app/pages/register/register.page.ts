import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="register-page">
      <section class="register-panel">
        <div class="register-card">
          <div class="register-header">
            <h1>Better Chat</h1>
            <h2>Create Account</h2>
            <p class="subtitle">Join our community today</p>
          </div>

          <form class="register-form" (ngSubmit)="register()">
            <div class="form-row">
              <div class="form-group">
                <label for="firstName">First Name</label>
                <input id="firstName" name="firstName" type="text" [(ngModel)]="firstName" placeholder="Your first name" maxlength="80" required />
              </div>
              <div class="form-group">
                <label for="lastName">Last Name</label>
                <input id="lastName" name="lastName" type="text" [(ngModel)]="lastName" placeholder="Your last name" maxlength="80" required />
              </div>
            </div>

            <div class="form-group">
              <label for="email">Email</label>
              <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="you@example.com" maxlength="254" required />
            </div>

            <div class="form-group">
              <label for="dateOfBirth">Date of birth</label>
              <input id="dateOfBirth" name="dateOfBirth" type="date" [(ngModel)]="dateOfBirth" required />
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="••••••••" minlength="8" maxlength="128" required />
            </div>

            <button type="submit" class="btn-register">Create Account</button>

            <div *ngIf="message()" [ngClass]="{'alert': true, 'alert-error': message().includes('failed'), 'alert-success': !message().includes('failed')}">
              {{ message() }}
            </div>
          </form>

          <div class="divider"></div>

          <p class="login-link">
            Already have an account?
            <a routerLink="/login">Sign in</a>
          </p>
        </div>
      </section>

      <section class="brand-panel-register" aria-label="Better Chat introduction">
        <div class="brand-content">
          <div class="brand-icon" aria-hidden="true">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.1"/>
              <path d="M32 16C28 16 25 19 25 23V33C25 37 28 40 32 40C36 40 39 37 39 33V23C39 19 36 16 32 16Z" fill="currentColor"/>
              <circle cx="32" cy="44" r="2" fill="currentColor"/>
            </svg>
          </div>
          <h3>Connect. Chat. Belong.</h3>
          <p>Join Better Chat and start connecting with communities you care about.</p>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      .register-page {
        min-height: 100vh;
        display: flex;
        background: var(--bg-light);
      }

      .register-panel {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 40px;
      }

      .register-card {
        width: 100%;
        max-width: 450px;
      }

      .register-header {
        margin-bottom: 32px;
      }

      .register-header h1 {
        font-size: 28px;
        font-weight: 700;
        margin: 0 0 8px 0;
        color: var(--primary-orange);
      }

      .register-header h2 {
        font-size: 24px;
        font-weight: 700;
        margin: 0 0 8px 0;
        color: var(--dark);
      }

      .subtitle {
        font-size: 14px;
        color: var(--grey);
        margin: 0;
      }

      .register-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }

      .form-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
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
        transition: border-color 160ms ease;
        background-color: var(--bg-white);
        height: 44px;
      }

      .form-group input:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      .btn-register {
        background-color: var(--primary-orange);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        padding: 12px 16px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        height: 44px;
        transition: background-color 160ms ease;
        margin-top: 8px;
      }

      .btn-register:hover {
        background-color: #EA580C;
      }

      .divider {
        height: 1px;
        background-color: var(--grey-lighter);
        margin: 24px 0;
      }

      .login-link {
        text-align: center;
        font-size: 14px;
        color: var(--grey);
        margin: 0;
      }

      .login-link a {
        color: var(--primary-orange);
        text-decoration: none;
        font-weight: 600;
      }

      .login-link a:hover {
        text-decoration: underline;
      }

      .alert {
        padding: 12px 14px;
        border-radius: var(--radius-md);
        font-size: 14px;
      }

      .alert-error {
        background-color: var(--danger-light);
        color: #7F1D1D;
      }

      .alert-success {
        background-color: var(--success-light);
        color: #065F46;
      }

      .brand-panel-register {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 40px;
        background: linear-gradient(135deg, rgba(249, 115, 22, 0.05) 0%, rgba(249, 115, 22, 0.02) 100%);
        border-left: 1px solid var(--grey-lighter);
      }

      .brand-content {
        text-align: center;
        max-width: 350px;
      }

      .brand-icon {
        margin-bottom: 24px;
        color: var(--primary-orange);
        display: flex;
        justify-content: center;
      }

      .brand-icon svg {
        width: 64px;
        height: 64px;
      }

      .brand-content h3 {
        font-size: 24px;
        font-weight: 700;
        margin: 0 0 12px 0;
        color: var(--dark);
      }

      .brand-content p {
        font-size: 14px;
        color: var(--grey);
        margin: 0;
        line-height: 1.6;
      }

      @media (max-width: 768px) {
        .register-page {
          flex-direction: column-reverse;
        }

        .register-panel,
        .brand-panel-register {
          border: none;
          padding: 40px 24px;
        }

        .register-panel {
          border-bottom: 1px solid var(--grey-lighter);
        }

        .brand-panel-register {
          border-top: 1px solid var(--grey-lighter);
        }

        .form-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class RegisterPage {
  firstName = '';
  lastName = '';
  email = '';
  dateOfBirth = '';
  password = '';
  message = signal('');

  constructor(
    private readonly api: ApiService,
    private readonly router: Router
  ) {}

  register(): void {
    this.message.set('');
    const firstName = this.firstName.trim();
    const lastName = this.lastName.trim();
    const email = this.email.trim().toLowerCase();
    if (!firstName || !lastName || !email || !email.includes('@') || !this.isValidDateOfBirth(this.dateOfBirth)) {
      this.message.set('Enter a valid name, email and date of birth.');
      return;
    }
    if (this.password.length < 8 || this.password.length > 128) {
      this.message.set('Password must be between 8 and 128 characters.');
      return;
    }

    this.api
      .register({
        firstName,
        lastName,
        email,
        dateOfBirth: this.dateOfBirth,
        password: this.password,
      })
      .subscribe({
        next: () => {
          this.message.set('Registration successful.');
          void this.router.navigate(['/login']);
        },
        error: (error) => {
          this.message.set(error?.error?.message || 'Registration failed.');
        },
      });
  }

  private isValidDateOfBirth(value: string): boolean {
    const date = new Date(`${value}T00:00:00`);
    const today = new Date();
    const age = today.getFullYear() - date.getFullYear() - ((today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) ? 1 : 0);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date <= today && age >= 1 && age <= 120;
  }
}
