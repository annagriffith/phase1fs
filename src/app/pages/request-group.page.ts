import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { AuthenticatedShellComponent } from '../authenticated-shell.component';
import { SessionService } from '../services/session.service';

@Component({
  selector: 'app-request-group-page',
  standalone: true,
  imports: [CommonModule, FormsModule, AuthenticatedShellComponent],
  template: `
    <app-authenticated-shell>
        <section class="request-content">
          <div class="request-card">
            <header class="request-card-header">
              <div class="request-heading-icon" aria-hidden="true">G</div>
              <div>
                <h1>Request New Group</h1>
                <p>Submit this request for Super Admin review.</p>
              </div>
            </header>

            <div class="request-card-body">
              <form class="group-form" (ngSubmit)="submit()">
                <div class="form-row">
                  <label for="group-name">Group Name <span class="required">*</span></label>
                  <small>Choose a clear and unique name for your community.</small>
                    <input id="group-name" [(ngModel)]="proposedName" name="proposedName" placeholder="Enter group name" maxlength="100" required />
                </div>

                <div class="form-row">
                  <label for="group-description">Description <span class="required">*</span></label>
                  <small>Provide a short description of what this group is about.</small>
                    <textarea id="group-description" [(ngModel)]="description" name="description" maxlength="500" placeholder="Enter group description" required></textarea>
                </div>

                <div class="form-row">
                  <label for="minimum-age">Minimum Age <span class="required">*</span></label>
                  <small>Minimum age required to join this group.</small>
                    <input id="minimum-age" type="number" [(ngModel)]="minimumAge" name="minimumAge" placeholder="Enter minimum age" min="1" max="120" required />
                </div>

                <div class="form-row">
                  <label for="theme-colour">Theme Colour <span class="required">*</span></label>
                  <small>Pick a colour to represent your group.</small>
                  <div class="colour-input">
                    <input id="theme-colour" type="color" [(ngModel)]="themeColor" name="themeColor" required />
                    <span class="colour-value">{{ themeColor }}</span>
                  </div>
                </div>

                <div class="form-row">
                  <label for="request-message">Message <span class="optional">(Optional)</span></label>
                  <small>Add any additional message for the Super Admin.</small>
                    <textarea id="request-message" [(ngModel)]="message" name="message" maxlength="500" placeholder="Enter additional message here"></textarea>
                </div>

                <p *ngIf="feedback()" class="feedback">{{ feedback() }}</p>
                <footer class="form-actions">
                  <button type="button" class="btn-back" (click)="back()">Back</button>
                  <button type="submit" class="btn-submit"><span>Submit Group Request</span></button>
                </footer>
              </form>

            </div>
          </div>
        </section>
    </app-authenticated-shell>
  `,
  styles: [
    `
      .request-content { width: 100%; }
      .request-card { overflow: hidden; background: var(--bg-white); border: 1px solid var(--grey-lighter); border-radius: var(--radius-lg); box-shadow: 0 8px 24px rgba(31, 41, 55, .06); }
      .request-card-header { display: flex; align-items: center; gap: 16px; padding: 24px; border-bottom: 1px solid var(--grey-lighter); }
      .request-heading-icon { width: 48px; height: 48px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 48px; border-radius: 50%; background: var(--orange-soft); font-size: 22px; }
      .request-card-header h1 { margin: 0 0 4px; font-size: 24px; }
      .request-card-header p { margin: 0; color: var(--grey); font-size: 13px; }
      .request-card-body { display: block; padding: 24px; }
      .group-form { min-width: 0; }
      .form-row { display: flex; flex-direction: column; gap: 5px; margin: 0 0 18px; }
      .form-row label { margin: 0; font-size: 13px; font-weight: 700; }
      .form-row small { color: var(--grey); font-size: 11px; }
      .form-row input, .form-row textarea { width: 100%; height: 40px; padding: 9px 11px; }
      .form-row textarea { min-height: 88px; }
      .required { color: var(--danger); }
      .optional { color: var(--grey); font-weight: 400; }
      .colour-input { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border: 1px solid var(--grey-lighter); border-radius: var(--radius-md); background: var(--bg-white); }
      .colour-input input[type="color"] { width: 40px; height: 32px; padding: 0; border: 0; box-shadow: none; cursor: pointer; }
      .colour-value { font-size: 12px; color: var(--grey); }
      .feedback { padding: 10px 12px; border-radius: var(--radius-md); background: var(--success-light); color: #065F46; font-size: 13px; }
      .form-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 16px; border-top: 1px solid var(--grey-lighter); }
      .form-actions button { height: 42px; margin: 0; }
      .btn-back { min-width: 128px; background: transparent; border: 1px solid var(--grey-lighter); color: var(--dark); }
      .btn-back:hover { background: var(--bg-light); }
      .btn-submit { min-width: 190px; background: var(--primary-orange); color: #fff; }
      .btn-submit:hover { background: #EA580C; }
      .submission-guide { align-self: start; padding: 16px; border: 1px solid #DDE3F5; border-radius: var(--radius-md); background: #FAFBFF; color: var(--dark); }
      .submission-guide h2 { display: flex; align-items: center; gap: 9px; margin: 0 0 16px; font-size: 14px; }
      .submission-guide h2 span { width: 23px; height: 23px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: #7655E8; color: #fff; }
      .submission-guide p { margin: 0 0 12px; color: var(--grey); font-size: 12px; }
      .submission-guide ul { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; font-size: 12px; }
      .submission-guide li::before { content: ''; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; margin-right: 8px; border: 1px solid var(--success); border-radius: 50%; }
      .guide-note { display: flex; gap: 9px; margin-top: 18px; padding-top: 16px; border-top: 1px solid #E5E7EB; color: #526B9E; font-size: 11px; line-height: 1.45; }

      .request-shell {
        display: flex;
        flex-direction: column;
        min-height: 100vh;
        background: var(--bg-light);
      }

      .topbar {
        height: var(--header-height);
        background: var(--bg-white);
        border-bottom: 1px solid var(--grey-lighter);
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 var(--content-padding);
      }

      .topbar a {
        color: var(--dark);
        text-decoration: none;
        font-weight: 500;
      }

      .workspace {
        display: grid;
        grid-template-columns: var(--sidebar-width) 1fr;
        flex: 1;
      }

      .sidebar {
        background: var(--bg-white);
        border-right: 1px solid var(--grey-lighter);
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .sidebar a {
        padding: 8px 12px;
        border-radius: var(--radius-md);
        color: var(--charcoal);
        text-decoration: none;
        font-size: 14px;
        transition: background 160ms;
      }

      .sidebar a:hover {
        background: var(--bg-light);
      }

      .content {
        padding: 32px;
        display: flex;
        justify-content: flex-start;
      }

      .content h1 {
        font-size: 24px;
        font-weight: 600;
        margin: 0 0 8px 0;
      }

      .content > p {
        font-size: 14px;
        color: var(--grey);
        margin: 0 0 24px 0;
      }

      .form-container {
        width: 100%;
        max-width: 600px;
        margin: 0 auto;
      }

      .form-row {
        margin: 20px 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      label {
        font-size: 14px;
        font-weight: 500;
        color: var(--dark);
      }

      input,
      textarea {
        padding: 12px 14px;
        border: 1px solid var(--grey-lighter);
        border-radius: var(--radius-md);
        font-size: 14px;
        font-family: inherit;
        background: var(--bg-white);
      }

      input:focus,
      textarea:focus {
        outline: none;
        border-color: var(--primary-orange);
        box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
      }

      textarea {
        min-height: 120px;
        resize: vertical;
      }

      button {
        margin-top: 24px;
        padding: 12px 16px;
        background: var(--primary-orange);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        height: 44px;
      }

      button:hover {
        background: #EA580C;
      }

      @media (max-width: 768px) {
        .request-card-body { grid-template-columns: 1fr; padding: 18px; }
        .request-card-header { padding: 18px; }
        .form-actions { align-items: stretch; flex-direction: column-reverse; }
        .form-actions button { width: 100%; }
        .workspace {
          grid-template-columns: 1fr;
        }

        .sidebar {
          display: none;
        }

        .content {
          padding: 24px;
        }
      }
    `,
  ],
})
export class RequestGroupPage implements OnInit {
  requesterId: number | null = null;
  currentUserName = 'User';
  proposedName = '';
  description = '';
  minimumAge = 18;
  themeColor = '#2563eb';
  message = '';
  feedback = signal('');

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
    private readonly session: SessionService
  ) {}

  ngOnInit(): void {
    const storedUser = localStorage.getItem('currentUser');
    const currentUser = storedUser ? (JSON.parse(storedUser) as { id: number; firstName?: string }) : null;
    this.requesterId = currentUser?.id ?? null;
    this.currentUserName = currentUser?.firstName || 'User';
  }

  logout(): void {
    this.session.clear();
    void this.api;
    window.location.href = '/login';
  }

  back(): void {
    void this.router.navigate(['/dashboard']);
  }

  submit(): void {
    if (!this.requesterId) {
      this.feedback.set('Please log in before submitting a group request.');
      return;
    }

    const proposedName = this.proposedName.trim();
    const description = this.description.trim();
    const minimumAge = Number(this.minimumAge);
    if (!proposedName || !description || !Number.isInteger(minimumAge) || minimumAge < 1 || minimumAge > 120) {
      this.feedback.set('Enter a group name, description and minimum age between 1 and 120.');
      return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(this.themeColor) || this.message.trim().length > 500) {
      this.feedback.set('Enter a valid theme colour and message.');
      return;
    }

    this.api
      .submitGroupRequest(this.requesterId, {
        proposedName,
        description,
        minimumAge,
        themeColor: this.themeColor,
        message: this.message.trim(),
      })
      .subscribe({
        next: () => {
          this.feedback.set('Group request submitted.');
          this.proposedName = '';
          this.description = '';
          this.minimumAge = 18;
          this.themeColor = '#2563eb';
          this.message = '';
          void this.router.navigate(['/dashboard']);
        },
        error: (error) => {
          this.feedback.set(error?.error?.message || 'Failed to submit group request.');
        },
      });
  }
}
