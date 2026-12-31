import { Router } from 'express';
import { z } from 'zod';
import { LegalPageModel, LegalPageSlug } from '../../database/models/LegalPage';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest, requireAuth, requireRole } from '../../middleware/authMiddleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { sanitizePlainText, sanitizeRichHtml, stripHtmlToText } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';

const router = Router();

const VALID_SLUGS = new Set<string>(['privacy', 'terms']);

const legalLocaleSchema = z.object({
  eyebrow: z.string().trim().min(1, 'Badge/eyebrow is required').max(120),
  title: z.string().trim().min(1, 'Page title is required').max(240),
  updated: z.string().trim().min(1, 'Date label is required').max(120),
  intro: z.string().trim().max(2000).optional().default(''),
  content: z
    .string()
    .max(100000)
    .refine((v) => stripHtmlToText(v, 100000).length > 0, 'Page content cannot be empty'),
});

const updateLegalPageSchema = z.object({
  en: legalLocaleSchema,
  bn: legalLocaleSchema,
});

function sanitizeLocale(locale: z.infer<typeof legalLocaleSchema>) {
  return {
    eyebrow: sanitizePlainText(locale.eyebrow, 120),
    title: sanitizePlainText(locale.title, 240),
    updated: sanitizePlainText(locale.updated, 120),
    intro: sanitizePlainText(locale.intro || '', 2000),
    content: sanitizeRichHtml(locale.content, 100000),
  };
}

function parseSlug(raw: string): LegalPageSlug {
  const slug = String(raw || '').trim().toLowerCase();
  if (!VALID_SLUGS.has(slug)) {
    throw new AppError(404, 'Legal page not found', 'NOT_FOUND');
  }
  return slug as LegalPageSlug;
}

// Public read endpoint — reads strictly from MongoDB
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = parseSlug(String(req.params.slug));
    const page = await LegalPageModel.findOne({ slug }).lean();
    if (!page) {
      throw new AppError(404, 'Legal page content not found in database', 'NOT_FOUND');
    }
    return sendSuccess(res, page, 'Legal page retrieved');
  })
);

// Admin save/update endpoint
router.put(
  '/:slug',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(updateLegalPageSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const slug = parseSlug(String(req.params.slug));
    const body = req.body as z.infer<typeof updateLegalPageSchema>;

    const doc = await LegalPageModel.findOneAndUpdate(
      { slug },
      {
        $set: {
          slug,
          en: sanitizeLocale(body.en),
          bn: sanitizeLocale(body.bn),
          updatedBy: req.auth!.sub,
        },
      },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_legal_page_updated',
      targetType: 'LegalPage',
      targetId: slug,
      details: { slug },
      req,
    });

    return sendSuccess(res, doc, 'Legal page saved successfully');
  })
);

export default router;
