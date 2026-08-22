import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="groups-page">
      <h1>Groups</h1>
      <a routerLink="/dashboard">Back to Home</a>
    </main>
  `,
  styles: [
    `
      .groups-page {
        max-width: 900px;
        margin: 2rem auto;
        padding: 0 1rem;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }

      a {
        color: #2563eb;
        text-decoration: none;
        font-weight: 600;
      }
    `,
  ],
})
export class GroupsPage {}
