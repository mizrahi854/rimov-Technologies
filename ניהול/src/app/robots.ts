import type { MetadataRoute } from 'next';

/** Everything in the workspace is private; the signing and admin pages say so explicitly. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: ['/app/agreement/', '/app/agreements', '/app/api/'] } };
}
