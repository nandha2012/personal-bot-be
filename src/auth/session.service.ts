import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { User, Session } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

export interface JwtPayload {
  sub: string; // user ID
  email: string;
  sessionId: string;
  iat?: number;
  exp?: number;
}

export interface SessionData {
  user: User;
  session: Session;
  accessToken: string;
}

@Injectable()
export class SessionService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async createSession(user: User): Promise<SessionData> {
    // Invalidate old sessions for this user
    await this.invalidateUserSessions(user.id);

    // Create new session
    const sessionToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const session = await this.prisma.session.create({
      data: {
        id: uuidv4(),
        userId: user.id,
        token: sessionToken,
        expiresAt,
      },
    });

    // Generate JWT access token
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      sessionId: session.id,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_SECRET') || 'dev-secret',
      expiresIn: '7d',
    });

    return {
      user,
      session,
      accessToken,
    };
  }

  async validateSession(sessionId: string): Promise<User | null> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (!session) {
      return null;
    }

    // Check if session is expired
    if (session.expiresAt < new Date()) {
      await this.prisma.session.delete({
        where: { id: sessionId },
      });
      return null;
    }

    return session.user;
  }

  async validateToken(token: string): Promise<User | null> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.config.get('JWT_SECRET') || 'dev-secret',
      });

      return this.validateSession(payload.sessionId);
    } catch {
      return null;
    }
  }

  async invalidateSession(sessionId: string): Promise<void> {
    await this.prisma.session.delete({
      where: { id: sessionId },
    });
  }

  async invalidateUserSessions(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { userId },
    });
  }

  async refreshSession(sessionId: string): Promise<SessionData | null> {
    const user = await this.validateSession(sessionId);
    if (!user) {
      return null;
    }

    return this.createSession(user);
  }

  async getUserFromToken(token: string): Promise<User> {
    const user = await this.validateToken(token);
    if (!user) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    return user;
  }
}
