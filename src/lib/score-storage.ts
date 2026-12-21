/** Browser helpers for score file addresses. Server storage lives in the API routes. */

export function localFileUrl(path: string): string {
  return `/api/files?path=${encodeURIComponent(path)}`;
}

export function publicScoreUrl(path: string): string {
  return `/api/files?bucket=public-scores&path=${encodeURIComponent(path)}`;
}
