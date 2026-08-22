import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="login-page">
      <section class="login-card">
        <h1>BetterCampus</h1>
        <h2>Login</h2>
        <p class="subtitle">Sign in to continue.</p>

        <form class="login-form" (ngSubmit)="login()">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="Enter your email" />

          <label for="password">Password</label>
          <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="Enter your password" />

          <button type="submit">Login</button>
          <p *ngIf="errorMessage" class="error-message">{{ errorMessage }}</p>
        </form>

        <p class="register-link">
          Need an account?
          <a routerLink="/register">Register</a>
        </p>
      </section>
    </main>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
        background: #f4f6f8;
      }

      .login-card {
        width: min(100%, 28rem);
        background: #ffffff;
        border: 1px solid #d9dee5;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
      }

      h1 {
        margin: 0;
        font-size: 2rem;
        color: #1f2937;
      }

      .subtitle {
        margin: 0.5rem 0 1.5rem;
        color: #4b5563;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      label {
        font-weight: 600;
        color: #1f2937;
      }

      input {
        width: 100%;
        padding: 0.75rem 0.9rem;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        font: inherit;
        box-sizing: border-box;
      }

      button {
        margin-top: 0.5rem;
        padding: 0.85rem 1rem;
        border: none;
        border-radius: 8px;
        background: #2563eb;
        color: #ffffff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }

      .register-link {
        margin: 1.25rem 0 0;
        color: #4b5563;
      }

      .error-message {
        margin: 0;
        color: #b91c1c;
      }

      a {
        color: #2563eb;
        text-decoration: none;
        font-weight: 600;
      }

      @media (max-width: 480px) {
        .login-card {
          padding: 1.5rem;
        }

        h1 {
          font-size: 1.75rem;
        }
      }
    `,
  ],
})
export class LoginPage {
  email = '';
  password = '';
  errorMessage = '';

  constructor(
    private readonly api: ApiService,
    private readonly router: Router
  ) {}

  login(): void {
    this.errorMessage = '';

    this.api.login(this.email, this.password).subscribe({
      next: (user) => {
        localStorage.setItem('currentUser', JSON.stringify(user));
        void this.router.navigate(['/dashboard']);
      },
      error: (error) => {
        this.errorMessage = error?.error?.message || 'Login failed.';
      },
    });
  }
}
