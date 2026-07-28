import { describe, it, expect, vi, beforeEach } from 'vitest';

const { uploadMock, getPublicUrlMock } = vi.hoisted(() => ({
  uploadMock: vi.fn(),
  getPublicUrlMock: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    storage: {
      from: () => ({
        upload: uploadMock,
        getPublicUrl: getPublicUrlMock,
      }),
    },
  }),
}));

const { uploadImage } = await import('../src/services/storage.service');

const validImage = `data:image/png;base64,${Buffer.from('fake-image-bytes').toString('base64')}`;

describe('uploadImage', () => {
  beforeEach(() => {
    uploadMock.mockReset();
    getPublicUrlMock.mockReset();
  });

  it('uploads the decoded buffer and returns the public URL', async () => {
    uploadMock.mockResolvedValue({ error: null });
    getPublicUrlMock.mockReturnValue({ data: { publicUrl: 'https://supabase.example/photo.png' } });

    const url = await uploadImage(validImage);

    expect(url).toBe('https://supabase.example/photo.png');
    expect(uploadMock).toHaveBeenCalledOnce();
  });

  it('throws AppError for a malformed data URL', async () => {
    await expect(uploadImage('not-a-data-url')).rejects.toThrow('Invalid image format');
  });

  it('throws AppError for a disallowed image extension', async () => {
    const disallowedImage = `data:image/php;base64,${Buffer.from('fake-image-bytes').toString('base64')}`;

    await expect(uploadImage(disallowedImage)).rejects.toThrow('Invalid image format');
  });

  it('throws AppError when the Supabase upload call returns an error', async () => {
    uploadMock.mockResolvedValue({ error: { message: 'bucket not found' } });

    await expect(uploadImage(validImage)).rejects.toThrow('Image upload failed');
  });
});
