export interface User {
  id: number;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  age?: number;
  role: 'user' | 'superAdmin';
  banned: boolean;
  profileImageData?: string;
}

export interface CurrentUser {
  id: number;
  firstName: string;
  lastName: string;
  role: 'user' | 'superAdmin';
  age?: number;
}

export function calculateAge(dateOfBirth: string, today = new Date()): number {
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  return today.getFullYear() - birthDate.getFullYear() - ((today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) ? 1 : 0);
}

export function isValidDateOfBirth(value: string, today = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  const age = calculateAge(value, today);
  return !Number.isNaN(date.getTime()) && date <= today && age >= 1 && age <= 120;
}
