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
  profileImageUrl?: string;
}
