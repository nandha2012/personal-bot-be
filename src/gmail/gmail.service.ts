import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { google } from 'googleapis';
import { AuthService } from '../auth/auth.service';

export interface GmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  isUnread: boolean;
}

export interface GmailMessagePage {
  messages: GmailMessage[];
  nextPageToken: string | null;
  /** Estimated total results for the current query */
  resultSizeEstimate: number;
}

interface GoogleApiError extends Error {
  code?: number;
}

@Injectable()
export class GmailService {
  constructor(private authService: AuthService) {}

  async listMessages(
    refreshToken: string,
    pageSize: number = 20,
    pageToken?: string,
    search?: string,
  ): Promise<GmailMessagePage> {
    try {
      const authClient = this.authService.getOAuthClient(refreshToken);
      const gmail = google.gmail({ version: 'v1', auth: authClient });

      // Default to inbox; prepend user search query when provided
      const q = search ? `in:inbox ${search}` : 'in:inbox';

      // Step 1 — list message IDs for this page
      const listRes = await gmail.users.messages.list({
        userId: 'me',
        maxResults: pageSize,
        q,
        ...(pageToken ? { pageToken } : {}),
      });

      const ids = listRes.data.messages ?? [];

      if (ids.length === 0) {
        return {
          messages: [],
          nextPageToken: null,
          resultSizeEstimate: listRes.data.resultSizeEstimate ?? 0,
        };
      }

      // Step 2 — fetch metadata for each message concurrently (single-page batch)
      const messages = await Promise.all(
        ids.map(async ({ id }) => {
          const msg = await gmail.users.messages.get({
            userId: 'me',
            id: id!,
            format: 'metadata',
            metadataHeaders: ['Subject', 'From', 'Date'],
          });

          const headers = msg.data.payload?.headers ?? [];
          const header = (name: string) =>
            headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
              ?.value ?? '';

          return {
            id: msg.data.id!,
            threadId: msg.data.threadId!,
            subject: header('Subject') || '(no subject)',
            from: header('From'),
            date: header('Date'),
            snippet: msg.data.snippet ?? '',
            isUnread: (msg.data.labelIds ?? []).includes('UNREAD'),
          };
        }),
      );

      return {
        messages,
        nextPageToken: listRes.data.nextPageToken ?? null,
        resultSizeEstimate: listRes.data.resultSizeEstimate ?? 0,
      };
    } catch (error) {
      console.error('Gmail API error:', error);

      if ((error as GoogleApiError).code === 401) {
        throw new UnauthorizedException(
          'Gmail access token expired. Please re-authenticate.',
        );
      }

      throw new InternalServerErrorException('Failed to fetch Gmail messages');
    }
  }
}
