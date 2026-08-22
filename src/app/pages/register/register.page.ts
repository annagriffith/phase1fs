import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="register-page">
      <section class="register-card">
        <h1>BetterCampus</h1>
        <h2>Register</h2>

        <form class="register-form">
          <label for="firstName">First name</label>
          <input id="firstName" type="text" placeholder="Enter your first name" />

          <label for="lastName">Last name</label>
          <input id="lastName" type="text" placeholder="Enter your last name" />

          <label for="email">Email</label>
          <input id="email" type="email" placeholder="Enter your email" />

          <label for="age">Age</label>
          <input id="age" type="number" placeholder="Enter your age" />

          <label for="password">Password</label>
          <input id="password" type="password" placeholder="Enter your password" />

          <button type="button">Register</button>
        </form>

        <p class="login-link">
          Already have an account?
          <a routerLink="/login">Login</a>
        </p>
      </section>
    </main>
  `,
  styles: [
    `
      .register-page {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
        background: #f4f6f8;
      }

      .register-card {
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

      h2 {
        margin: 0.5rem 0 1.5rem;
        color: #1f2937;
      }

      .register-form {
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

      .login-link {
        margin: 1.25rem 0 0;
        color: #4b5563;
      }

      a {
        color: #2563eb;
        text-decoration: none;
        font-weight: 600;
      }

      @media (max-width: 480px) {
        .register-card {
          padding: 1.5rem;
        }

        h1 {
          font-size: 1.75rem;
        }
      }
    `,
  ],
})
export class RegisterPage {}
