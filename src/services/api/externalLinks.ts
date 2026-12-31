import { authedFetch, z } from './common';

export type ExternalLinkCategory = {
  id: string;
  school_id: string;
  name: string;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type ExternalLink = {
  id: string;
  school_id: string;
  category_id: string;
  title: string;
  url: string;
  display_order: number;
  created_at: string;
  updated_at: string;
};

const categorySchema = z.object({
  id: z.string(),
  school_id: z.string(),
  name: z.string(),
  display_order: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
});

const linkSchema = z.object({
  id: z.string(),
  school_id: z.string(),
  category_id: z.string(),
  title: z.string(),
  url: z.string(),
  display_order: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
});

export async function fetchCategories(schoolId: string): Promise<ExternalLinkCategory[]> {
  return authedFetch(
    { method: 'GET', url: `/external-link-categories?school_id=${schoolId}` },
    z.array(categorySchema),
  );
}

export async function createCategory(body: { school_id: string; name: string }): Promise<ExternalLinkCategory> {
  return authedFetch(
    { method: 'POST', url: '/external-link-categories', body },
    categorySchema,
  );
}

export async function deleteCategory(id: string): Promise<void> {
  await authedFetch(
    { method: 'DELETE', url: `/external-link-categories/${id}` },
    z.any(),
  );
}

export async function reorderCategories(
  schoolId: string,
  items: { id: string; display_order: number }[],
): Promise<void> {
  await authedFetch(
    { method: 'PATCH', url: '/external-link-categories/reorder', body: { school_id: schoolId, items } },
    z.any(),
  );
}

export async function fetchLinks(schoolId: string, categoryId?: string): Promise<ExternalLink[]> {
  const qs = categoryId
    ? `/external-links?school_id=${schoolId}&category_id=${categoryId}`
    : `/external-links?school_id=${schoolId}`;
  return authedFetch({ method: 'GET', url: qs }, z.array(linkSchema));
}

export async function createLink(body: {
  school_id: string;
  category_id: string;
  title: string;
  url: string;
}): Promise<ExternalLink> {
  return authedFetch(
    { method: 'POST', url: '/external-links', body },
    linkSchema,
  );
}

export async function deleteLink(id: string): Promise<void> {
  await authedFetch(
    { method: 'DELETE', url: `/external-links/${id}` },
    z.any(),
  );
}

export async function reorderLinks(
  schoolId: string,
  items: { id: string; display_order: number }[],
): Promise<void> {
  await authedFetch(
    { method: 'PATCH', url: '/external-links/reorder', body: { school_id: schoolId, items } },
    z.any(),
  );
}
