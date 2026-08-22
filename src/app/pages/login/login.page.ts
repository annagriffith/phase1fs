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
      <section class="brand-panel" aria-label="BetterCampus introduction">
        <div class="graduation-cap" aria-hidden="true"><span></span></div>
        <h1>BetterCampus</h1>
        <p>Learn. Connect. Grow.</p>
      </section>

      <section class="login-panel">
        <div class="login-content">
          <h2>Welcome Back!</h2>
          <p class="subtitle">Sign in to continue</p>

          <form class="login-form" (ngSubmit)="login()">
            <label for="email">Email Address</label>
            <input id="email" name="email" type="email" [(ngModel)]="email" placeholder="Email Address" />

            <label for="password">Password</label>
            <input id="password" name="password" type="password" [(ngModel)]="password" placeholder="Password" />

            <a class="forgot-link" href="#">Forgot password?</a>
            <button type="submit">Login</button>
            <p *ngIf="errorMessage" class="error-message">{{ errorMessage }}</p>
          </form>

          <p class="register-link">Don't have an account? <a routerLink="/register">Register</a></p>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: flex;
        background: #ffffff;
      }

      .brand-panel,
      .login-panel {
        min-height: 100vh;
        box-sizing: border-box;
      }

      .brand-panel {
        width: 50%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border: 1px solid #222222;
        color: #111111;
      }

      .login-panel {
        width: 50%;
        display: flex;
        justify-content: center;
        border-top: 1px solid #222222;
        border-right: 1px solid #222222;
        border-bottom: 1px solid #222222;
      }

      .login-content {
        width: min(74%, 430px);
        padding-top: 10.5rem;
      }

      .graduation-cap {
        width: 88px;
        height: 48px;
        position: relative;
        margin-bottom: 1.5rem;
        border: 3px solid #111111;
        transform: perspective(80px) rotateX(12deg) rotateZ(-1deg);
        clip-path: polygon(50% 0, 100% 32%, 50% 64%, 0 32%);
      }

      .graduation-cap span {
        position: absolute;
        width: 42px;
        height: 22px;
        left: 20px;
        top: 28px;
        border: 3px solid #111111;
        border-top: 0;
        border-radius: 0 0 50% 50%;
      }

      h1 {
        margin: 0;
        font-size: clamp(2.5rem, 4vw, 3.4rem);
        font-weight: 400;
        letter-spacing: -0.04em;
      }

      .brand-panel p {
        margin: 1rem 0 0;
        font-size: 1.25rem;
        letter-spacing: 0.02em;
      }

      h2 {
        margin: 0;
        font-size: 2rem;
        letter-spacing: -0.03em;
      }

      .subtitle {
        margin: 0.5rem 0 2.25rem;
        color: #333333;
        font-size: 1.05rem;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      label {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
      }

      input {
        width: 100%;
        box-sizing: border-box;
        padding: 0.95rem 1rem;
        border: 1px solid #9b9b9b;
        border-radius: 0;
        font: inherit;
        font-size: 1rem;
      }

      button {
        margin-top: 1rem;
        padding: 0.95rem 1rem;
        border: none;
        border-radius: 0;
        background: #111111;
        color: #ffffff;
        font: inherit;
        font-size: 1rem;
        cursor: pointer;
      }

      .forgot-link,
      .register-link {
        color: #111111;
      }

      .forgot-link {
        margin-top: 0.25rem;
        font-size: 0.9rem;
        font-weight: 600;
      }

      .error-message {
        margin: 0;
        color: #b91c1c;
      }

      .register-link {
        margin: 1.25rem 0 0;
        font-size: 0.95rem;
      }

      a {
        color: inherit;
        text-decoration: underline;
      }

      @media (max-width: 700px) {
        .login-page {
          flex-direction: column;
        }

        .brand-panel,
        .login-panel {
          width: 100%;
          min-height: auto;
          border: 1px solid #222222;
        }

        .brand-panel {
          padding: 4rem 1.5rem 3rem;
        }

        .login-panel {
          padding: 3rem 1.5rem 4rem;
        }

        .login-content {
          width: min(100%, 430px);
          padding-top: 0;
        }

        h2 {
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
