import { describe, it, expect } from 'vitest';
import { createPostSchema, updatePostSchema, commentSchema } from '../src/schemas/post.schema';

describe('createPostSchema', () => {
  it('parses a valid payload and defaults tags to an empty array', () => {
    const result = createPostSchema.parse({
      title: 'Sunset',
      message: 'A nice evening',
      image: 'data:image/png;base64,abc123',
    });

    expect(result.tags).toEqual([]);
  });

  it('rejects a payload missing a title', () => {
    expect(() =>
      createPostSchema.parse({ message: 'A nice evening', image: 'data:image/png;base64,abc123' })
    ).toThrow();
  });
});

describe('updatePostSchema', () => {
  it('parses a valid payload and defaults tags to an empty array', () => {
    const result = updatePostSchema.parse({
      title: 'Sunset',
      message: 'A nice evening',
    });

    expect(result.tags).toEqual([]);
  });

  it('rejects a payload missing a title', () => {
    expect(() => updatePostSchema.parse({ message: 'A nice evening' })).toThrow();
  });

  it('rejects a payload missing a message', () => {
    expect(() => updatePostSchema.parse({ title: 'Sunset' })).toThrow();
  });
});

describe('commentSchema', () => {
  it('rejects an empty comment value', () => {
    expect(() => commentSchema.parse({ value: '' })).toThrow();
  });
});
