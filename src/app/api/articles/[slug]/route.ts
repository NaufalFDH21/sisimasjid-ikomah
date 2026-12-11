import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { ensureUniqueArticleSlug } from "@/lib/articles-server";
import { articleUpdateSchema, validateStrictInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const article = await prisma.article.findFirst({
    where: {
      slug,
      isPublished: true,
    },
  });

  if (!article) {
    return NextResponse.json(
      { error: "Artikel tidak ditemukan atau belum dipublikasikan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ article });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: idOrSlug } = await context.params;
  const auth = await requireAuthAndRole(["TAKMIR"], {
    resourceType: "ARTICLE",
    resourceId: idOrSlug,
    endpointPath: `/api/articles/${idOrSlug}`,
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

  const parsed = validateStrictInput(articleUpdateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.article.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Artikel tidak ditemukan." },
      { status: 404 }
    );
  }

  let nextSlug = existing.slug;
  if (parsed.data.slug) {
    nextSlug = await ensureUniqueArticleSlug(parsed.data.slug, existing.id);
  }

  const nextPublished =
    parsed.data.isPublished !== undefined
      ? parsed.data.isPublished
      : existing.isPublished;

  const updated = await prisma.article.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      slug: nextSlug,
      ...(parsed.data.category !== undefined
        ? { category: parsed.data.category }
        : {}),
      ...(parsed.data.excerpt !== undefined
        ? { excerpt: parsed.data.excerpt }
        : {}),
      ...(parsed.data.content !== undefined
        ? { content: parsed.data.content }
        : {}),
      ...(parsed.data.authorLabel !== undefined
        ? { authorLabel: parsed.data.authorLabel }
        : {}),
      isPublished: nextPublished,
      publishedAt:
        !existing.isPublished && nextPublished
          ? new Date()
          : existing.publishedAt,
    },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "UPDATE_ARTICLE",
    resourceType: "ARTICLE",
    resourceId: updated.id,
    detail: `Takmir memperbarui artikel: ${updated.title}`,
  });

  return NextResponse.json({ article: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: idOrSlug } = await context.params;
  const auth = await requireAuthAndRole(["TAKMIR"], {
    resourceType: "ARTICLE",
    resourceId: idOrSlug,
    endpointPath: `/api/articles/${idOrSlug}`,
  });
  if (!auth.ok) return auth.response;

  const existing = await prisma.article.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Artikel tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.article.delete({
    where: { id: existing.id },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "DELETE_ARTICLE",
    resourceType: "ARTICLE",
    resourceId: existing.id,
    detail: `Takmir menghapus artikel: ${existing.title}`,
  });

  return NextResponse.json({ deleted: true, id: existing.id });
}
