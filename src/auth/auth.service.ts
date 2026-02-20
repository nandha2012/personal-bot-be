import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { google, Auth } from 'googleapis';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { SessionService, SessionData } from './session.service';
import { User } from '@prisma/client';

export interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  token_type?: string | null;
  expiry_date?: number | null;
}

@Injectable()
export class AuthService {
  private oauthClient: Auth.OAuth2Client;

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private sessionService: SessionService,
  ) {
    this.oauthClient = new google.auth.OAuth2(
      config.get('GOOGLE_CLIENT_ID'),
      config.get('GOOGLE_CLIENT_SECRET'),
      config.get('GOOGLE_REDIRECT_URI'),
    );
  }

  getAuthUrl() {
    return this.oauthClient.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
      ],
    });
  }

  async handleGoogleCallback(code: string): Promise<SessionData> {
    try {
      // Get tokens from Google
      const { tokens } = await this.oauthClient.getToken(code);

      if (!tokens.access_token) {
        throw new BadRequestException(
          'Failed to obtain access token from Google',
        );
      }

      // Get user info from Google
      const userInfo = await this.getGoogleUserInfo(tokens.access_token);

      // Find or create user in database
      const user = await this.findOrCreateUser(userInfo, tokens);
      console.log('Authenticated user:', {
        id: user.id,
        email: user.email,
        name: user.name,
      });
      // Create session and JWT token
      const sessionData = await this.sessionService.createSession(user);
      console.log('Session created:', sessionData);
      return sessionData;
    } catch (error) {
      console.error('Google callback error:', error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException('Authentication failed');
    }
  }

  private async getGoogleUserInfo(
    accessToken: string,
  ): Promise<GoogleUserInfo> {
    const oauth2 = google.oauth2({
      version: 'v2',
      auth: this.oauthClient,
    });

    this.oauthClient.setCredentials({ access_token: accessToken });

    const { data } = await oauth2.userinfo.get();

    if (!data.email || !data.id) {
      throw new BadRequestException('Failed to get user info from Google');
    }

    return {
      id: data.id,
      email: data.email,
      name: data.name || data.email,
      picture: data.picture || undefined,
    };
  }

  private async findOrCreateUser(
    googleUser: GoogleUserInfo,
    tokens: GoogleTokens,
  ): Promise<User> {
    // Check if user exists by Google ID
    let user = await this.prisma.user.findUnique({
      where: { googleId: googleUser.id },
    });

    if (user) {
      // Update existing user with latest tokens
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          name: googleUser.name,
          accessToken: tokens.access_token || null,
          refreshToken: tokens.refresh_token || user.refreshToken,
          updatedAt: new Date(),
        },
      });
    } else {
      // Check if user exists by email (for migration)
      const existingUser = await this.prisma.user.findUnique({
        where: { email: googleUser.email },
      });

      if (existingUser) {
        // Update existing user with Google ID
        user = await this.prisma.user.update({
          where: { id: existingUser.id },
          data: {
            googleId: googleUser.id,
            name: googleUser.name,
            accessToken: tokens.access_token || null,
            refreshToken: tokens.refresh_token || existingUser.refreshToken,
            updatedAt: new Date(),
          },
        });
      } else {
        // Create new user
        user = await this.prisma.user.create({
          data: {
            email: googleUser.email,
            name: googleUser.name,
            googleId: googleUser.id,
            accessToken: tokens.access_token || null,
            refreshToken: tokens.refresh_token || null,
          },
        });
      }
    }

    return user;
  }

  async getTokens(code: string): Promise<GoogleTokens> {
    const { tokens } = await this.oauthClient.getToken(code);
    return tokens as GoogleTokens;
  }

  getOAuthClient(refreshToken?: string) {
    if (refreshToken) {
      this.oauthClient.setCredentials({
        refresh_token: refreshToken,
      });
    }
    return this.oauthClient;
  }

  async getUserById(userId: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
    });
  }

  async refreshUserTokens(userId: string): Promise<User | null> {
    const user = await this.getUserById(userId);
    if (!user || !user.refreshToken) {
      return null;
    }

    try {
      this.oauthClient.setCredentials({
        refresh_token: user.refreshToken,
      });

      const { credentials } = await this.oauthClient.refreshAccessToken();
      const typedCredentials = credentials as GoogleTokens;

      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: {
          accessToken: typedCredentials.access_token || null,
          refreshToken: typedCredentials.refresh_token || user.refreshToken,
          updatedAt: new Date(),
        },
      });

      return updatedUser;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return null;
    }
  }
}
