import { permissionsFor } from './auth-user';

describe('permissionsFor', () => {
  it('otorga acceso total al superadmin', () => {
    expect(permissionsFor('superadmin')).toEqual(['*']);
  });

  it('limita al árbitro a operar sus partidos y sincronizar', () => {
    const permissions = permissionsFor('referee');

    expect(permissions).toContain('match:event');
    expect(permissions).toContain('sync:use');
    expect(permissions).not.toContain('catalog:manage');
    expect(permissions).not.toContain('user:read');
  });

  it('devuelve lista vacía para roles desconocidos', () => {
    expect(permissionsFor('intruso')).toEqual([]);
  });
});
