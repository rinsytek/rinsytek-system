import { jsonOk, withAuth } from '@rinsytek_system/api/http/responses';
import { buildDriveAuthUrl, createDriveOAuthState } from '../_lib/driveOAuth';

export const GET = withAuth(async (_request, user) => {
  const state = createDriveOAuthState(user.userId);
  const url = buildDriveAuthUrl(state);
  return jsonOk({ url });
});
