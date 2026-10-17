import type { Request } from 'express';

export interface RequestPrincipal {
  role: 'admin' | 'moderator';
  id: string | null;
  username: string;
  mustChangePassword: boolean;
}

export interface AuthenticatedRequest extends Request {
  principal?: RequestPrincipal;
}
