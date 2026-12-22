import { jsonOk, withPublic } from '@rinsytek_system/api/http/responses';

export const GET = withPublic(async () => {
  return jsonOk({ status: 'ok', timestamp: new Date().toISOString() });
});
