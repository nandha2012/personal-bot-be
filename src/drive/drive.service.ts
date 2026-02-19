import { Injectable } from '@nestjs/common';
import { google } from 'googleapis';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class DriveService {
  constructor(private authService: AuthService) {}

  async listFiles(refreshToken: string) {
    const authClient = this.authService.getOAuthClient(refreshToken);

    const drive = google.drive({
      version: 'v3',
      auth: authClient,
    });

    const res = await drive.files.list({
      pageSize: 10,
      fields: 'files(id,name,mimeType,modifiedTime)',
    });

    return res.data.files;
  }
}
