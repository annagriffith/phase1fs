import { Injectable } from '@angular/core';
import { User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly key = 'currentUser';

  getCurrentUser(): Omit<User, 'password'> | null {
    const value = localStorage.getItem(this.key);
    if (!value) return null;

    try {
      return JSON.parse(value) as Omit<User, 'password'>;
    } catch {
      this.clear();
      return null;
    }
  }

  setCurrentUser(user: Omit<User, 'password'>): void {
    localStorage.setItem(this.key, JSON.stringify(user));
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }
}
