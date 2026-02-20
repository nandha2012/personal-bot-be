import {
  Controller,
  Get,
  Post,
  Query,
  Res,
  BadRequestException,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';
import { Response } from 'express';
import { User } from '@prisma/client';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private sessionService: SessionService,
  ) {}

  @Get('google')
  redirectToGoogle(@Res() res: Response) {
    const url = this.authService.getAuthUrl();
    res.redirect(url);
  }

  @Get('google/callback')
  async handleCallback(@Query('code') code: string, @Res() res: Response) {
    if (!code) {
      throw new BadRequestException('Authorization code is required');
    }

    try {
      // Handle Google OAuth callback and create session
      const sessionData = await this.authService.handleGoogleCallback(code);

      // Set JWT token in cookie (optional, for web apps)
      res.cookie('access_token', sessionData.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Redirect to frontend success page with token in URL (for development)
      const frontendUrl = `http://localhost:5173/drive?token=${sessionData.accessToken}`;
      res.redirect(frontendUrl);
    } catch (error) {
      console.error('Authentication failed:', error);
      res.redirect('http://localhost:5173/login?error=auth_failed');
    }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getCurrentUser(@CurrentUser() user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Query('sessionId') sessionId: string) {
    if (!sessionId) {
      throw new BadRequestException('Session ID is required');
    }

    const sessionData = await this.sessionService.refreshSession(sessionId);
    if (!sessionData) {
      throw new BadRequestException('Invalid or expired session');
    }

    return {
      accessToken: sessionData.accessToken,
      user: {
        id: sessionData.user.id,
        email: sessionData.user.email,
        name: sessionData.user.name,
      },
    };
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentUser() user: User, @Res() res: Response) {
    // Invalidate all user sessions
    await this.sessionService.invalidateUserSessions(user.id);

    // Clear cookie
    res.clearCookie('access_token');

    return res.json({ message: 'Logged out successfully' });
  }

  @Get('check')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  checkAuth(@CurrentUser() user: User) {
    return {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }
}
