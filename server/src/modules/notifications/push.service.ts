import type WebPushType from 'web-push';
import { PushSubscriptionModel, WebPushConfigModel } from '../../database/models/PushSubscription';
import { UserModel } from '../../database/models/User';
import { ADMIN_ROLES } from '../../middleware/authMiddleware';
import { logger } from '../../utils/logger';

let webpushInstance: typeof WebPushType | null = null;
const dynamicImport = new Function('specifier', 'return import(specifier)') as <T>(
  specifier: string
) => Promise<T>;

async function getWebPush(): Promise<typeof WebPushType> {
  if (webpushInstance) return webpushInstance;
  const mod = await dynamicImport<{ default?: typeof WebPushType } & typeof WebPushType>('web-push');
  webpushInstance = mod.default ?? mod;
  return webpushInstance;
}

let cachedKeys: { publicKey: string; privateKey: string } | null = null;
let keysInitPromise: Promise<{ publicKey: string; privateKey: string }> | null = null;

async function ensureVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (cachedKeys) return cachedKeys;
  if (keysInitPromise) return keysInitPromise;

  keysInitPromise = (async () => {
    const webpush = await getWebPush();
    const vapidSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:support@deyney.com';
    const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
    const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
    if (envPub && envPriv) {
      webpush.setVapidDetails(vapidSubject, envPub, envPriv);
      cachedKeys = { publicKey: envPub, privateKey: envPriv };
      return cachedKeys;
    }

    let doc = await WebPushConfigModel.findOne({ key: 'vapid' })
      .lean<{ publicKey: string; privateKey: string }>()
      .exec();
    if (!doc) {
      const generated = webpush.generateVAPIDKeys();
      doc = await WebPushConfigModel.findOneAndUpdate(
        { key: 'vapid' },
        {
          $setOnInsert: {
            key: 'vapid',
            publicKey: generated.publicKey,
            privateKey: generated.privateKey,
          },
        },
        { upsert: true, new: true }
      )
        .lean<{ publicKey: string; privateKey: string }>()
        .exec();
    }

    webpush.setVapidDetails(vapidSubject, doc!.publicKey, doc!.privateKey);
    cachedKeys = { publicKey: doc!.publicKey, privateKey: doc!.privateKey };
    return cachedKeys;
  })().finally(() => {
    keysInitPromise = null;
  });

  return keysInitPromise;
}

export async function getVapidPublicKey(): Promise<string> {
  const { publicKey } = await ensureVapidKeys();
  return publicKey;
}

export async function sendAdminWebPush(payload: {
  title: string;
  body: string;
  url: string;
  tag: string;
}): Promise<void> {
  try {
    const webpush = await getWebPush();
    await ensureVapidKeys();
    const activeAdmins = await UserModel.find({
      role: { $in: ADMIN_ROLES },
      status: 'active',
    })
      .select('_id')
      .lean();
    if (activeAdmins.length === 0) return;

    const activeAdminIds = activeAdmins.map((u) => u._id);
    // Clean up orphaned subscriptions belonging to suspended, deleted, or non-admin accounts
    await PushSubscriptionModel.deleteMany({ userId: { $nin: activeAdminIds } }).catch(
      () => undefined
    );

    const subscriptions = await PushSubscriptionModel.find({
      userId: { $in: activeAdminIds },
    }).lean();
    if (subscriptions.length === 0) return;

    const jsonPayload = JSON.stringify(payload);
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.keys.p256dh,
                auth: sub.keys.auth,
              },
            },
            jsonPayload
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410 || statusCode === 403) {
            await PushSubscriptionModel.deleteOne({ _id: sub._id }).catch(() => undefined);
          } else {
            logger.warn({ err, statusCode, endpoint: sub.endpoint }, 'Failed to deliver Web Push notification');
          }
        }
      })
    );
  } catch (err) {
    logger.warn({ err }, 'sendAdminWebPush error');
  }
}
