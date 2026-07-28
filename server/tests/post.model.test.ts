import { describe, it, expect } from 'vitest';
import { PostModel } from '../src/models/post.model';

describe('PostModel', () => {
  it('uses a createdAt default factory, not a fixed Date evaluated at schema-definition time', () => {
    const defaultValue = PostModel.schema.path('createdAt').options.default;
    expect(typeof defaultValue).toBe('function');

    const first = defaultValue();
    const second = defaultValue();
    expect(first).not.toBe(second); // distinct Date instances per call
  });
});
