import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { ensureUniqueArticleSlug } from "@/lib/articles-server";
import { ARTICLE_CATEGORIES, type ArticleCategory } from "@/lib/types";
import { articleCreateSchema, validateStrictInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const manage = searchParams.get("manage") === "1";
  const rawCategory = searchParams.get("category")?.trim() || "";
  const queryText = searchParams.get("q")?.trim() || "";

  let includeDrafts = false;
  if (manage) {
    const session = await getSessionUser();
    if (
      session?.role === "TAKMIR" &&
      session.status === "ACTIVE" &&
      !session.mustChangePassword
    ) {
      includeDrafts = true;
    }
  }

  const validCategory = (ARTICLE_CATEGORIES as readonly string[]).includes(
    rawCategory
  )
    ? (rawCategory as ArticleCategory)
    : null;

  const articles = await prisma.article.findMany({
    where: {
      ...(includeDrafts ? {} : { isPublished: true }),
      ...(validCategory ? { category: validCategory } : {}),
      ...(queryText
        ? { title: { contains: queryText, mode: "insensitive" } }
        : {}),
    },
    orderBy: { publishedAt: "desc" },
  });

  return NextResponse.json({ articles });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["TAKMIR"], {
    resourceType: "ARTICLE",
    endpointPath: "/api/articles",
  });
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = validateStrictInput(articleCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const uniqueSlug = await ensureUniqueArticleSlug(
    parsed.data.slug || parsed.data.title
  );

  const created = await prisma.article.create({
    data: {
      slug: uniqueSlug,
      title: parsed.data.title,
      category: parsed.data.category,
      excerpt: parsed.data.excerpt,
      content: parsed.data.content,
      authorLabel: parsed.data.authorLabel,
      isPublished: parsed.data.isPublished,
      publishedAt: new Date(),
      createdById: auth.user.id,
    },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_ARTICLE",
    resourceType: "ARTICLE",
    resourceId: created.id,
    detail: `Takmir menerbitkan artikel (${created.isPublished ? "Publik" : "Draf"}): ${created.title}`,
  });

  return NextResponse.json({ article: created }, { status: 201 });
}
