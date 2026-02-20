import {
  Controller,
  Get,
  Query,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { User } from '@prisma/client';
import { GmailService } from './gmail.service';
import { AuthService } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

interface GmailError extends Error {
  status?: number;
}

@Controller('gmail')
@UseGuards(JwtAuthGuard)
export class GmailController {
  constructor(
    private gmailService: GmailService,
    private authService: AuthService,
  ) {}

  @Get('messages')
  async listMessages(
    @CurrentUser() user: User,
    @Query('pageSize') pageSize?: string,
    @Query('pageToken') pageToken?: string,
    @Query('search') search?: string,
  ) {
    const refreshToken = user.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException(
        'User has no refresh token. Please re-authenticate.',
      );
    }

    const size = pageSize ? parseInt(pageSize, 10) : 20;
    const term = search?.trim() || undefined;

    try {
      return await this.gmailService.listMessages(
        refreshToken,
        size,
        pageToken,
        term,
      );
    } catch (error) {
      if ((error as GmailError).status === 401) {
        const updatedUser = await this.authService.refreshUserTokens(user.id);
        if (updatedUser?.refreshToken) {
          return await this.gmailService.listMessages(
            updatedUser.refreshToken,
            size,
            pageToken,
            term,
          );
        }
      }
      throw error;
    }
  }
}
