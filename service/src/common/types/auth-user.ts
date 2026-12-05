export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
};

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  superadmin: ['*'],
  organizer: [
    'tournament:read',
    'tournament:manage',
    'team:read',
    'team:manage',
    'player:read',
    'player:manage',
    'match:read',
    'match:manage',
    'match:finalize',
    'catalog:read',
    'user:read',
  ],
  referee: [
    'tournament:read',
    'match:read',
    'match:event',
    'match:finalize',
    'sync:use',
  ],
  manager: ['tournament:read', 'team:read', 'player:read', 'match:read'],
};

export function permissionsFor(role: string): string[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
