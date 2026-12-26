import { iconResponse } from '@/components/icon-art';

export const dynamic = 'force-static';
export function GET() {
  return iconResponse(64, { crop: true });
}
