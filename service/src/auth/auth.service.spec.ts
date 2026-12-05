import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  const user = {
    id: 'user-1',
    name: 'Ana Ríos',
    email: 'ana@silbato.mx',
    passwordHash: '',
    active: true,
    role: { code: 'organizer' },
  };

  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    refreshToken: { create: jest.Mock };
  };
  let jwt: { signAsync: jest.Mock };
  let config: { get: jest.Mock };

  beforeEach(async () => {
    user.passwordHash = await hash('Organiza123!', 4);

    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        update: jest.fn().mockResolvedValue(user),
      },
      refreshToken: { create: jest.fn().mockResolvedValue({}) },
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    config = {
      get: jest.fn((key: string) =>
        key === 'JWT_REFRESH_TTL' ? '7d' : undefined,
      ),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
  });

  it('emite tokens y permisos con credenciales válidas', async () => {
    const result = await service.login('ANA@silbato.mx ', 'Organiza123!');

    expect(result.accessToken).toBe('access-token');
    expect(result.user.role).toBe('organizer');
    expect(result.user.permissions).toContain('tournament:manage');
    expect(result.refreshToken).toHaveLength(96);
    expect(prisma.refreshToken.create).toHaveBeenCalled();
  });

  it('rechaza contraseñas incorrectas sin revelar el motivo', async () => {
    await expect(
      service.login('ana@silbato.mx', 'incorrecta'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza usuarios inactivos', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...user, active: false });

    await expect(
      service.login('ana@silbato.mx', 'Organiza123!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('calcula la expiración del refresh token desde la configuración', () => {
    expect(service.refreshCookieMaxAge()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
