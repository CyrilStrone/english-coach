import { type SyncConfig, SyncFileSchema } from './sync.schema';
import { decodeBase64, encodeBase64 } from './sync.utils';

export class GitHubError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

function headers(token: string) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function fileUrl(config: SyncConfig) {
  const repo = config.repo.trim().replace(/^\/+|\/+$/g, '');
  const path = config.path
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://api.github.com/repos/${repo}/contents/${path}`;
}

function errorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

export async function ensurePrivateRepo(config: SyncConfig) {
  const repo = config.repo.trim().replace(/^\/+|\/+$/g, '');
  const response = await fetch(`https://api.github.com/repos/${repo}`, { headers: headers(config.token) });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new GitHubError(response.status, errorMessage(payload, `GitHub returned ${response.status}`));
  }

  const payload = (await response.json()) as { private?: boolean };
  if (payload.private !== true) throw new GitHubError(400, 'repository_not_private');
}

export interface RemoteSyncFile {
  sha: string;
  file: ReturnType<typeof SyncFileSchema.parse>;
}

export interface GitHubRepoSummary {
  fullName: string;
  defaultBranch: string;
}

export async function listPrivateRepos(token: string): Promise<GitHubRepoSummary[]> {
  const response = await fetch(
    'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
    { headers: headers(token) },
  );
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new GitHubError(response.status, errorMessage(payload, `GitHub returned ${response.status}`));
  }

  const payload = (await response.json()) as {
    full_name?: string;
    default_branch?: string;
    private?: boolean;
  }[];

  return payload
    .filter((repo): repo is { full_name: string; default_branch?: string; private: true } =>
      Boolean(repo.private && repo.full_name),
    )
    .map((repo) => ({ defaultBranch: repo.default_branch || 'main', fullName: repo.full_name }));
}

export async function listBranches(config: SyncConfig): Promise<string[]> {
  const repo = config.repo.trim().replace(/^\/+|\/+$/g, '');
  const response = await fetch(`https://api.github.com/repos/${repo}/branches?per_page=100`, {
    headers: headers(config.token),
  });
  if (response.status === 404 || response.status === 409) return [];
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new GitHubError(response.status, errorMessage(payload, `GitHub returned ${response.status}`));
  }

  const payload = (await response.json()) as { name?: string }[];
  return payload.map((branch) => branch.name).filter((name): name is string => Boolean(name));
}

export async function readRemoteFile(config: SyncConfig): Promise<RemoteSyncFile | null> {
  const url = `${fileUrl(config)}?ref=${encodeURIComponent(config.branch.trim() || 'main')}`;
  const response = await fetch(url, { headers: headers(config.token) });

  if (response.status === 404) return null;

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new GitHubError(response.status, errorMessage(payload, `GitHub returned ${response.status}`));
  }

  const payload = (await response.json()) as { content?: string; sha?: string };
  if (!payload.content || !payload.sha) throw new GitHubError(500, 'GitHub returned an empty file payload');

  const file = SyncFileSchema.parse(JSON.parse(decodeBase64(payload.content)));
  return { file, sha: payload.sha };
}

export async function writeRemoteFile(config: SyncConfig, file: unknown, sha?: string) {
  const content = encodeBase64(JSON.stringify(file, null, 2));
  const branch = config.branch.trim() || 'main';

  const put = async (includeBranch: boolean) => {
    const body = {
      content,
      message: `sync: ${new Date().toISOString()}`,
      ...(sha ? { sha } : {}),
      ...(includeBranch ? { branch } : {}),
    };

    const response = await fetch(fileUrl(config), {
      body: JSON.stringify(body),
      headers: headers(config.token),
      method: 'PUT',
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new GitHubError(response.status, errorMessage(payload, `GitHub returned ${response.status}`));
    }

    const payload = (await response.json()) as { content?: { sha?: string } };
    const nextSha = payload.content?.sha;
    if (!nextSha) throw new GitHubError(500, 'GitHub did not return the new file sha');
    return nextSha;
  };

  try {
    return await put(true);
  } catch (reason) {
    // An empty repository has no branch until the first commit. Retry without
    // the branch so GitHub creates the default branch from this file.
    if (!sha && reason instanceof GitHubError && (reason.status === 404 || reason.status === 422)) {
      return put(false);
    }
    throw reason;
  }
}
