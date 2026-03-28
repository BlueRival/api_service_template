import { vi } from 'vitest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NestFactory } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import daemonix from 'daemonix';
import {
  mockLogger,
  getMockLoggerHistory,
  clearMockLoggerHistory,
} from '../test/utils/setup.js';
import { createTestConfig } from '../test/utils/config.js';

vi.mock('daemonix', () => ({
  default: vi.fn(),
}));

vi.mock('@nestjs/core', () => ({
  NestFactory: {
    create: vi.fn(),
  },
  APP_PIPE: 'APP_PIPE',
  APP_FILTER: 'APP_FILTER',
}));

describe('bootstrap', () => {
  const testConfig = createTestConfig();
  let mockApp: INestApplication;
  let mockListen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    clearMockLoggerHistory();
    mockLogger();
    testConfig.beforeEach();

    mockListen = vi.fn().mockResolvedValue(undefined);

    mockApp = {
      listen: mockListen,
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as INestApplication;

    // eslint-disable-next-line @typescript-eslint/unbound-method
    vi.mocked(NestFactory.create).mockResolvedValue(mockApp);
  });

  afterEach(() => {
    testConfig.afterEach();
  });

  async function testHarness(configValues: Record<string, string>) {
    testConfig.set(configValues);
    vi.resetModules();
    clearMockLoggerHistory();

    const { bootstrap } = await import('./main.js');
    bootstrap();

    const daemonixCall = vi.mocked(daemonix).mock.calls[0];
    const AppClass = daemonixCall[0].app as unknown as new () => {
      init(): Promise<void>;
    };
    const appInstance = new AppClass();
    await appInstance.init();

    // eslint-disable-next-line @typescript-eslint/unbound-method
    const nestFactoryCall = vi.mocked(NestFactory.create).mock.calls[0];
    const listenCall = mockListen.mock.calls[0];
    const logHistory = getMockLoggerHistory();

    return {
      daemonixConfig: daemonixCall[0],
      nestFactoryModule: nestFactoryCall[0],
      nestFactoryOptions: nestFactoryCall[1] as { logger?: unknown },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      listenPort: listenCall ? listenCall[0] : undefined,
      logMessages: logHistory
        .filter((entry) => entry.type === 'log')
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        .map((entry) => entry.value.message),
      daemonixLogFn: daemonixCall[0].log,
    };
  }

  it('calls daemonix with BootstrapApp class', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '1',
    });

    expect(result.daemonixConfig.app).toBeDefined();
  }, 10000);

  it('passes worker count to daemonix', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '3',
    });

    expect(result.daemonixConfig.workers?.count).toBe(3);
  });

  it('passes auto worker count to daemonix', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: 'auto',
    });

    expect(result.daemonixConfig.workers?.count).toBe('auto');
  });

  it('treats worker count 0 as falsy and defaults to 1', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '0',
    });

    // z.coerce.number() will coerce '0' -> 0, and the code uses `|| 1` to fallback
    expect(result.daemonixConfig.workers?.count).toBe(1);
  });

  it('uses default worker count of 1 when not configured', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
    });

    expect(result.daemonixConfig.workers?.count).toBe(1);
  });

  it('calls app.listen with port from config', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '8080',
      DAEMONIX__WORKERS__COUNT: '1',
    });

    expect(result.listenPort).toBe(8080);
  });

  it('logs key initialization messages', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '1',
    });

    expect(result.logMessages).toContain('Init called');
    expect(result.logMessages).toContain('App context created');
    expect(result.logMessages).toContain('App listening on port 3000');
    expect(result.logMessages).toContain('Init done');
  });

  it('daemonix log function maps log levels correctly', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '1',
    });

    expect(result.daemonixLogFn).toBeDefined();
    if (!result.daemonixLogFn) {
      return;
    }

    clearMockLoggerHistory();
    result.daemonixLogFn('info', 'test info');
    result.daemonixLogFn('warning', 'test warning');
    result.daemonixLogFn('error', 'test error');

    const history = getMockLoggerHistory();
    expect(
      history.find((e) => e.type === 'info' && e.value.message === 'test info'),
    ).toBeDefined();
    expect(
      history.find(
        (e) => e.type === 'warn' && e.value.message === 'test warning',
      ),
    ).toBeDefined();
    expect(
      history.find(
        (e) => e.type === 'error' && e.value.message === 'test error',
      ),
    ).toBeDefined();
  });

  it('daemonix log function defaults to error for unknown level and forwards meta', async () => {
    const result = await testHarness({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '1',
    });

    expect(result.daemonixLogFn).toBeDefined();
    if (!result.daemonixLogFn) {
      return;
    }

    clearMockLoggerHistory();
    const meta = { foo: 'bar' };
    // @ts-expect-error intentionally passing unknown level to exercise fallback
    result.daemonixLogFn('unknown-level', 'test unknown', meta);

    const history = getMockLoggerHistory();
    const entry = history.find(
      (e) => e.type === 'error' && e.value.message === 'test unknown',
    );
    expect(entry).toBeDefined();
    expect(entry?.value.meta).toEqual(meta);
  });

  it('dinit logs and aborts when app is not initialized', async () => {
    testConfig.set({
      DAEMONIX__WORKERS__COUNT: '1',
    });
    vi.resetModules();
    clearMockLoggerHistory();

    const { bootstrap } = await import('./main.js');
    bootstrap();

    const daemonixCall = vi.mocked(daemonix).mock.calls[0];
    const AppClass = daemonixCall[0].app as unknown as new () => {
      dinit(): Promise<void>;
    };
    const appInstance = new AppClass();

    await appInstance.dinit();

    // close should not be called because init never ran
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(mockApp.close).not.toHaveBeenCalled();

    const logHistory = getMockLoggerHistory()
      .filter((e) => e.type === 'log')
      .map((e) => e.value.message as string);

    expect(logHistory).toContain('Dinit called');
    expect(logHistory).toContain("app doesn't exist, aborting dinit");
  });

  it('dinit closes app when initialized', async () => {
    testConfig.set({
      EXPRESS__LISTEN_PORT: '3000',
      DAEMONIX__WORKERS__COUNT: '1',
    });
    vi.resetModules();
    clearMockLoggerHistory();

    const { bootstrap } = await import('./main.js');
    bootstrap();

    const daemonixCall = vi.mocked(daemonix).mock.calls[0];
    const AppClass = daemonixCall[0].app as unknown as new () => {
      init(): Promise<void>;
      dinit(): Promise<void>;
    };

    const appInstance = new AppClass();
    await appInstance.init();
    clearMockLoggerHistory();
    await appInstance.dinit();

    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(mockApp.close).toHaveBeenCalledTimes(1);

    const logHistory = getMockLoggerHistory()
      .filter((e) => e.type === 'log')
      .map((e) => e.value.message as string);

    expect(logHistory).toContain('Dinit called');
    expect(logHistory).toContain('app closing');
    expect(logHistory).toContain('app closed');
  });
});
