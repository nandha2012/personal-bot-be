import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { google } from 'googleapis';
import { AuthService } from '../auth/auth.service';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

export interface DriveFilePage {
  files: DriveFile[];
  nextPageToken: string | null;
}

interface GoogleApiError extends Error {
  code?: number;
}

@Injectable()
export class DriveService {
  constructor(private authService: AuthService) {}

  async listFiles(
    refreshToken: string,
    pageSize: number = 20,
    pageToken?: string,
    search?: string,
  ): Promise<DriveFilePage> {
    try {
      const authClient = this.authService.getOAuthClient(refreshToken);
      const drive = google.drive({ version: 'v3', auth: authClient });

      // Base: owned, not trashed. Append name filter when a search term is given.
      // name contains '...' is case-insensitive and searches across all folders.
      const q = search
        ? `'me' in owners and trashed = false and name contains '${search.replace(/'/g, "\\'")}'`
        : `'me' in owners and trashed = false`;

      const res = await drive.files.list({
        pageSize,
        q,
        fields: 'nextPageToken, files(id,name,mimeType,modifiedTime)',
        orderBy: 'modifiedTime desc',
        ...(pageToken ? { pageToken } : {}),
      });

      const files = (res.data.files ?? []).map((file) => ({
        id: file.id!,
        name: file.name!,
        mimeType: file.mimeType!,
        modifiedTime: file.modifiedTime!,
      }));

      return {
        files,
        nextPageToken: res.data.nextPageToken ?? null,
      };
    } catch (error) {
      console.error('Drive API error:', error);

      if ((error as GoogleApiError).code === 401) {
        throw new UnauthorizedException(
          'Google Drive access token expired. Please re-authenticate.',
        );
      }

      throw new InternalServerErrorException('Failed to fetch Drive files');
    }
  }

  async findFolderByName(
    refreshToken: string,
    name: string,
  ): Promise<string | null> {
    const authClient = this.authService.getOAuthClient(refreshToken);
    const drive = google.drive({ version: 'v3', auth: authClient });

    const res = await drive.files.list({
      q: `mimeType = 'application/vnd.google-apps.folder' and name = '${name.replace(/'/g, "\\'")}' and 'me' in owners and trashed = false`,
      fields: 'files(id)',
      pageSize: 1,
    });

    return res.data.files?.[0]?.id ?? null;
  }

  async getFilesByFolder(
    refreshToken: string,
    folderId: string,
    pageSize: number = 20,
    pageToken?: string,
    search?: string,
  ): Promise<DriveFilePage> {
    try {
      const authClient = this.authService.getOAuthClient(refreshToken);
      const drive = google.drive({ version: 'v3', auth: authClient });

      const baseQ = `'${folderId}' in parents and 'me' in owners and trashed = false`;
      const q = search
        ? `${baseQ} and name contains '${search.replace(/'/g, "\\'")}'`
        : baseQ;

      const res = await drive.files.list({
        pageSize,
        q,
        fields: 'nextPageToken, files(id,name,mimeType,modifiedTime)',
        orderBy: 'modifiedTime desc',
        ...(pageToken ? { pageToken } : {}),
      });

      const files = (res.data.files ?? []).map((file) => ({
        id: file.id!,
        name: file.name!,
        mimeType: file.mimeType!,
        modifiedTime: file.modifiedTime!,
      }));

      return {
        files,
        nextPageToken: res.data.nextPageToken ?? null,
      };
    } catch (error) {
      console.error('Drive API error:', error);

      if ((error as GoogleApiError).code === 401) {
        throw new UnauthorizedException(
          'Google Drive access token expired. Please re-authenticate.',
        );
      }

      throw new InternalServerErrorException('Failed to fetch folder files');
    }
  }

  async getFileContent(
    refreshToken: string,
    fileId: string,
  ): Promise<string | null> {
    try {
      const authClient = this.authService.getOAuthClient(refreshToken);

      const drive = google.drive({
        version: 'v3',
        auth: authClient,
      });

      // Get file metadata first
      const fileMetadata = await drive.files.get({
        fileId,
        fields: 'mimeType,name',
      });

      // Only fetch content for text-based files
      const textMimeTypes = [
        'text/plain',
        'text/csv',
        'application/pdf',
        'application/vnd.google-apps.document',
        'application/vnd.google-apps.spreadsheet',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ];

      if (!textMimeTypes.includes(fileMetadata.data.mimeType!)) {
        return null;
      }

      const res = await drive.files.get({
        fileId,
        alt: 'media',
      });

      return res.data as string;
    } catch (error) {
      console.error('Drive file content error:', error);

      if ((error as GoogleApiError).code === 401) {
        throw new UnauthorizedException(
          'Google Drive access token expired. Please re-authenticate.',
        );
      }

      throw new InternalServerErrorException('Failed to fetch file content');
    }
  }
}
