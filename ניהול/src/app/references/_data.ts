import 'server-only';
import { cache } from 'react';
import { listCategories } from './actions';

/** One categories read per request, shared by generateMetadata and the page. */
export const categoriesOnce = cache(() => listCategories());
