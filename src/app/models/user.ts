export interface User {
  id: number;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  age: number;
  role: 'user' | 'groupAdmin' | 'superAdmin';
  banned: boolean;
}
