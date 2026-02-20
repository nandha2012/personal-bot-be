import {
  Controller,
  Get,
  UseGuards,
  Param,
  Query,
  UnauthorizedException,
} from '@nestjs/common';

interface DriveError extends Error {
  status?: number;
}
import { DriveService } from './drive.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthService } from '../auth/auth.service';
import { User } from '@prisma/client';

@Controller('drive')
@UseGuards(JwtAuthGuard)
export class DriveController {
  constructor(
    private driveService: DriveService,
    private authService: AuthService,
  ) {}

  @Get('files')
  async listFiles(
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

    const resolveAndList = async (token: string) => {
      const folderId = await this.driveService.findFolderByName(
        token,
        'knowledge_base',
      );
      if (!folderId) return { files: [], nextPageToken: null };
      return this.driveService.getFilesByFolder(
        token,
        folderId,
        size,
        pageToken,
        term,
      );
    };

    try {
      return await resolveAndList(refreshToken);
    } catch (error) {
      if ((error as DriveError).status === 401) {
        const updatedUser = await this.authService.refreshUserTokens(user.id);
        if (updatedUser?.refreshToken) {
          return await resolveAndList(updatedUser.refreshToken);
        }
      }
      throw error;
    }
  }

  @Get('folders/:folderId/files')
  async getFilesByFolder(
    @CurrentUser() user: User,
    @Param('folderId') folderId: string,
    @Query('pageSize') pageSize?: string,
    @Query('pageToken') pageToken?: string,
  ) {
    const refreshToken = user.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException(
        'User has no refresh token. Please re-authenticate.',
      );
    }

    const size = pageSize ? parseInt(pageSize, 10) : 20;

    try {
      return await this.driveService.getFilesByFolder(
        refreshToken,
        folderId,
        size,
        pageToken,
      );
    } catch (error) {
      if ((error as DriveError).status === 401) {
        const updatedUser = await this.authService.refreshUserTokens(user.id);
        if (updatedUser?.refreshToken) {
          return await this.driveService.getFilesByFolder(
            updatedUser.refreshToken,
            folderId,
            size,
            pageToken,
          );
        }
      }
      throw error;
    }
  }

  @Get('files/:fileId/content')
  async getFileContent(
    @CurrentUser() user: User,
    @Param('fileId') fileId: string,
  ) {
    const refreshToken = user.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException(
        'User has no refresh token. Please re-authenticate.',
      );
    }

    try {
      return await this.driveService.getFileContent(refreshToken, fileId);
    } catch (error) {
      // If token expired, try to refresh
      if ((error as DriveError).status === 401) {
        const updatedUser = await this.authService.refreshUserTokens(user.id);
        if (updatedUser?.refreshToken) {
          return await this.driveService.getFileContent(
            updatedUser.refreshToken,
            fileId,
          );
        }
      }
      throw error;
    }
  }
}
