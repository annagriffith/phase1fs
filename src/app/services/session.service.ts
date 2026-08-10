import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly key = 'currentUserId';

  getCurrentUserId(): number | null {
    const value = localStorage.getItem(this.key);
    const parsed = Number(value);
    return Number.isInteger(parsed) ? parsed : null;
  }

  setCurrentUserId(userId: number): void {
    localStorage.setItem(this.key, String(userId));
  }
}
