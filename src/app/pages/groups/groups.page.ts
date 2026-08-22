import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Group } from '../../models/group';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="groups-page">
      <h1>Groups</h1>
      <a routerLink="/dashboard">Back to Home</a>

      <p *ngIf="message" class="message">{{ message }}</p>

      <section class="group-section">
        <h2>My Groups</h2>
        <p *ngIf="myGroups.length === 0">You are not a member of any groups yet.</p>
        <article *ngFor="let group of myGroups" class="group-card">
          <h3>{{ group.name }}</h3>
          <p>{{ group.description }}</p>
          <p>Minimum age: {{ group.minimumAge }}</p>
        </article>
      </section>

      <section class="group-section">
        <h2>Available Groups</h2>
        <p *ngIf="availableGroups.length === 0">No other groups are available.</p>
        <article *ngFor="let group of availableGroups" class="group-card">
          <h3>{{ group.name }}</h3>
          <p>{{ group.description }}</p>
          <p>Minimum age: {{ group.minimumAge }}</p>
        </article>
      </section>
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

      .group-section {
        margin-top: 2rem;
      }

      .group-card {
        border: 1px solid #d9dee5;
        border-radius: 8px;
        padding: 1rem;
        margin-top: 0.75rem;
        background: #ffffff;
      }

      .message {
        color: #b91c1c;
        margin-top: 1rem;
      }
    `,
  ],
})
export class GroupsPage implements OnInit {
  myGroups: Group[] = [];
  availableGroups: Group[] = [];
  message = '';

  constructor(
    private readonly api: ApiService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number }) : null;

    if (!currentUser) {
      this.message = 'Unable to identify the current user.';
      return;
    }

    this.api.getGroups().subscribe({
      next: (groups) => {
        this.myGroups = groups.filter((group) => group.memberIds.includes(currentUser.id));
        this.availableGroups = groups.filter((group) => !group.memberIds.includes(currentUser.id));
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.message = 'Failed to load groups.';
      },
    });
  }
}
