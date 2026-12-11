import { prisma } from "@/lib/prisma";
import { slugifyTitle } from "@/lib/articles";

/**
 * Resolves a unique URL slug for an article, appending an incremental numeric
 * suffix if another article already uses the base slug.
 */
export async function ensureUniqueArticleSlug(
  rawSource: string,
  excludeArticleId?: string
): Promise<string> {
  const base = slugifyTitle(rawSource) || "artikel-masjid-ikomah";
  let candidate = base;

  for (let i = 2; i <= 100; i++) {
    const existing = await prisma.article.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeArticleId) {
      return candidate;
    }
    candidate = `${base}-${i}`;
  }

  return `${base}-${Date.now().toString(36)}`;
}
