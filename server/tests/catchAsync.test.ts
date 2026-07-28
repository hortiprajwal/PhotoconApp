import { describe, it, expect, vi } from 'vitest';
import { catchAsync } from '../src/utils/catchAsync';

describe('catchAsync', () => {
  it('forwards a rejected promise error to next', async () => {
    const error = new Error('boom');
    const handler = catchAsync(async () => {
      throw error;
    });
    const next = vi.fn();

    await handler({} as any, {} as any, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('does not call next when the handler resolves', async () => {
    const handler = catchAsync(async () => {});
    const next = vi.fn();

    await handler({} as any, {} as any, next);

    expect(next).not.toHaveBeenCalled();
  });
});
