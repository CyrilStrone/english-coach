import { afterEach, describe, expect, it, vi } from 'vitest';

import { readRemoteFileAt, writeRemoteFile } from './sync.github';

const config = {
  branch: 'main',
  path: 'openstudia-data.json',
  repo: 'owner/repo',
  token: 'token',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitHub requests', () => {
  it('reads the remote file without the HTTP cache', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(readRemoteFileAt(config, 'main')).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/contents/'),
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('writes the remote file without the HTTP cache', async () => {
    const fetchMock = vi.fn(async () => ({
      json: async () => ({ content: { sha: 'next' } }),
      ok: true,
      status: 200,
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(writeRemoteFile(config, {})).resolves.toBe('next');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ cache: 'no-store', method: 'PUT' }),
    );
  });
});
