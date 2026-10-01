import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { SessionService } from '../../services/session.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="login-page">
      <section class="brand-panel" aria-label="Better Chat introduction">
        <div class="brand-content">
          <div class="brand-icon" aria-hidden="true">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.1"/>
              <path d="M32 16C28 16 25 19 25 23V33C25 37 28 40 32 40C36 40 39 37 39 33V23C39 19 36 16 32 16Z" fill="currentColor"/>
              <circle cx="32" cy="44" r="2" fill="currentColor"/>
            </svg>
          </div>
          <h1>Better Chat</h1>
          <p class="tagline">Connect. Chat. Belong.</p>
        </div>
      </section>

      <section class="login-panel">
        <div class="login-card">
          <div class="login-header">
            <h2>Welcome Back</h2>
            <p class="subtitle">Sign in to your account</p>
          </div>

          <form class="login-form" (ngSubmit)="login()">
            <div class="form-group">
              <label for="email">Email</label>
              <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="you@example.com" maxlength="254" required />
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="••••••••" required />
            </div>

            <button type="submit" class="btn-sign-in">Sign In</button>

            <div *ngIf="errorMessage()" class="alert alert-error">{{ errorMessage() }}</div>
          </form>

          <div class="divider"></div>

          <div class="footer-actions">
            <p class="footer-text">Don't have an account? <a routerLink="/register">Sign up</a></p>
          </div>

          <section class="demo-credentials" aria-label="Demo credentials">
            <h3>Demo</h3>
            <p><strong>Email</strong> <code>superadmin@bettercampus.com</code></p>
            <p><strong>Password</strong> <code>admin123</code></p>
          </section>

        </div>
      </section>
    </main>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: flex;
        background: var(--bg-light);
      }

      .brand-panel {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 40px;
        background: linear-gradient(135deg, rgba(249, 115, 22, 0.05) 0%, rgba(249, 115, 22, 0.02) 100%);
        border-right: 1px solid var(--grey-lighter);
      }

      .brand-content {
        text-align: center;
        max-width: 400px;
      }

      .brand-icon {
        margin-bottom: 32px;
        color: var(--primary-orange);
        display: flex;
        justify-content: center;
      }

      .brand-icon svg {
        width: 80px;
        height: 80px;
      }

      .brand-panel h1 {
        font-size: 40px;
        font-weight: 700;
        margin: 0 0 16px 0;
        color: var(--dark);
      }

      .tagline {
        font-size: 18px;
        color: var(--grey);
        margin: 0;
      }

      .login-panel {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 40px;
      }

      .login-card {
        width: 100%;
        max-width: 400px;
      }

      .login-header {
        margin-bottom: 32px;
      }

      .login-header h2 {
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

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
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
      }

      .form-group input:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      .btn-sign-in {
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

      .btn-sign-in:hover {
        background-color: #EA580C;
      }

      .btn-sign-in:active {
        background-color: #DC2626;
      }

      .divider {
        height: 1px;
        background-color: var(--grey-lighter);
        margin: 24px 0;
      }

      .footer-actions {
        display: flex;
        justify-content: center;
        margin-bottom: 24px;
      }

      .demo-credentials {
        padding: 12px 14px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        background: var(--bg-white);
        color: var(--grey);
        font-size: 12px;
      }

      .demo-credentials h3 {
        margin: 0 0 6px;
        color: var(--dark);
        font-size: 13px;
      }

      .demo-credentials p { margin: 3px 0 0; }
      .demo-credentials code { color: var(--dark); }

      .footer-text {
        font-size: 14px;
        color: var(--grey);
        margin: 0;
      }

      .footer-text a {
        color: var(--primary-orange);
        text-decoration: none;
        font-weight: 600;
      }

      .footer-text a:hover {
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

      @media (max-width: 768px) {
        .login-page {
          flex-direction: column;
        }

        .brand-panel {
          border-right: none;
          border-bottom: 1px solid var(--grey-lighter);
          padding: 40px 24px;
        }

        .login-panel {
          padding: 40px 24px;
        }

        .brand-panel h1 {
          font-size: 32px;
        }
      }
    `,
  ],
})
export class LoginPage {
  email = '';
  password = '';
  errorMessage = signal('');

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    const currentUser = this.session.getCurrentUser();
    if (currentUser && this.session.getToken()) {
      this.api.getProfile(currentUser.id).subscribe({
        next: () => void this.router.navigate(['/dashboard']),
        error: () => {
          this.session.clear();
          this.checkSetupStatus();
        },
      });
      return;
    }

    this.session.clear();
    this.checkSetupStatus();
  }

  private checkSetupStatus(): void {
    this.api.getSetupStatus().subscribe({
      next: ({ setupRequired }) => {
        if (setupRequired) {
          void this.router.navigate(['/setup']);
        }
      },
      error: () => {
        this.errorMessage.set('Unable to check setup status right now.');
      },
    });
  }

  login(): void {
    this.errorMessage.set('');
    const email = this.email.trim().toLowerCase();
    if (!email || !email.includes('@') || !this.password) {
      this.errorMessage.set('Enter a valid email and password.');
      return;
    }

    this.api.login(email, this.password).subscribe({
      next: ({ user, token }) => {
        this.session.setSession(user, token);
        void this.router.navigate(['/dashboard']);
      },
      error: (error) => {
        this.errorMessage.set(error?.error?.message || 'Login failed.');
      },
    });
  }

}
