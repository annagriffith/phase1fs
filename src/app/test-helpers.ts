import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { ApiService } from './services/api.service';
import { SessionService } from './services/session.service';
import { SocketService } from './services/socket.service';

export function createApiMock(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return new Proxy(overrides, {
    get(target, property: string) {
      if (property in target) return target[property];
      return () => of([]);
    },
  });
}

export function createSocketMock() {
  return {
    history$: new Subject<never>(),
    messages$: new Subject<never>(),
    joined$: new Subject<never>(),
    left$: new Subject<never>(),
    members$: new Subject<never>(),
    typing$: new Subject<never>(),
    errors$: new Subject<never>(),
    connect: vi.fn(),
    joinChannel: vi.fn(() => of({ ok: true })),
    sendMessage: vi.fn(),
    setTyping: vi.fn(),
    leaveChannel: vi.fn(),
    disconnect: vi.fn(),
  };
}

export async function configurePage<T>(component: Type<T>, api: Record<string, unknown>) {
  const session = {
    getCurrentUser: vi.fn(() => null),
    setCurrentUser: vi.fn(),
    clear: vi.fn(),
  };
  const socket = createSocketMock();

  await TestBed.configureTestingModule({
    imports: [component],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: SessionService, useValue: session },
      { provide: SocketService, useValue: socket },
    ],
  }).compileComponents();

  return { session, socket, router: TestBed.inject(Router) };
}

export function setRouteParams(params: Record<string, string>): void {
  const route = TestBed.inject(ActivatedRoute);
  (route.snapshot as unknown as { params: Record<string, string> }).params = params;
}