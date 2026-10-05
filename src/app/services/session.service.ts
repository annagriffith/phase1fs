import { Injectable } from '@angular/core';
import { calculateAge, CurrentUser, User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly key = 'currentUser';

  getCurrentUser(): CurrentUser | null {
    const value = localStorage.getItem(this.key);
    if (!value) return null;

    try {
      return JSON.parse(value) as CurrentUser;
    } catch {
      this.clear();
      return null;
    }
  }

  setCurrentUser(user: Omit<User, 'password'>): void {
    const age = user.age ?? (user.dateOfBirth ? calculateAge(user.dateOfBirth) : undefined);
    localStorage.setItem(this.key, JSON.stringify({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      ...(age === undefined ? {} : { age }),
    }));
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }
}
