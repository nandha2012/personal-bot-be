import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { Observable } from 'rxjs';

@Injectable()
export class MessagingService {
  constructor(@Inject('REDIS_CLIENT') private readonly client: ClientProxy) {}

  /** Fire-and-forget: publish an event to a Redis channel. */
  emit<T>(pattern: string, data: T): Observable<unknown> {
    return this.client.emit(pattern, data);
  }

  /** Request/response: send a message and await a reply. */
  send<TResult, TInput>(pattern: string, data: TInput): Observable<TResult> {
    return this.client.send<TResult, TInput>(pattern, data);
  }

  async onApplicationShutdown() {
    await this.client.close();
  }
}
