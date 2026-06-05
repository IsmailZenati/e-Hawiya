import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export type IdentityRole = 'admin' | 'operator' | 'auditor' | 'logger' | 'user';

export const Roles = (...roles: IdentityRole[]) => SetMetadata(ROLES_KEY, roles);

