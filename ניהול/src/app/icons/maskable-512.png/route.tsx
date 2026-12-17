import { iconResponse } from '@/components/icon-art';

export const dynamic = 'force-static';
export function GET() {
  return iconResponse(512, { maskable: true });
}
