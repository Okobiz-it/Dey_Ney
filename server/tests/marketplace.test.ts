import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import { connectDatabase, disconnectDatabase } from '../src/database/connection';
import { createApp } from '../src/app';
import { attachChatSocket } from '../src/sockets/chatSocket';
import { UserModel } from '../src/database/models/User';
import { hashPassword } from '../src/utils/crypto';

let mongod: MongoMemoryServer;
let server: http.Server;
let baseUrl: string;
let app: ReturnType<typeof createApp>;

describe('BongoHaat Marketplace End-to-End API & Socket Integration', () => {
  let adminAgent: ReturnType<typeof request.agent>;
  let vendorAgent: ReturnType<typeof request.agent>;
  let vendor2Agent: ReturnType<typeof request.agent>;
  let guestAgent: ReturnType<typeof request.agent>;
  let guest2Agent: ReturnType<typeof request.agent>;

  let categoryId = '';
  let cat2Id = '';
  let vendorProfileId = '';
  let vendorProductId = '';
  let vendorProductSlug = '';
  let adminProductId = '';
  let prodCat2Id = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());

    app = createApp();
    server = http.createServer(app);
    attachChatSocket(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Seed admin user directly for test
    await UserModel.create({
      email: 'superadmin@test.local',
      passwordHash: await hashPassword('Admin@123456'),
      role: 'super_admin',
      name: 'Test Admin',
      status: 'active',
      emailVerified: true,
    });

    adminAgent = request.agent(server);
    vendorAgent = request.agent(server);
    vendor2Agent = request.agent(server);
    guestAgent = request.agent(server);
    guest2Agent = request.agent(server);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (mongod) await mongod.stop();
  });

  it('returns healthy status on /api/v1/health', async () => {
    const res = await request(server).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
  });

  it('registers vendor, enforces pending approval, verifies email, and activates via admin', async () => {
    const reg = await vendorAgent.post('/api/v1/auth/vendor/register').send({
      businessName: 'Dhakaiya Craft House',
      contactPerson: 'Karim Uddin',
      email: 'karim@vendor.local',
      phone: '01712345678',
      password: 'Vendor@123456',
      district: 'Dhaka',
      area: 'Mirpur',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.status).toBe('pending');
    vendorProfileId = reg.body.data.vendorId;

    // Duplicate email rejected
    const dup = await request(server).post('/api/v1/auth/vendor/register').send({
      businessName: 'Dup Store',
      contactPerson: 'Dup',
      email: 'karim@vendor.local',
      phone: '01712345679',
      password: 'Vendor@123456',
      district: 'Dhaka',
    });
    expect(dup.status).toBe(409);

    // Verify email token
    const verify = await request(server)
      .post('/api/v1/auth/verify-email')
      .send({ token: reg.body.data.devVerificationToken });
    expect(verify.status).toBe(200);

    // Register second vendor for cross-vendor isolation tests
    const reg2 = await vendor2Agent.post('/api/v1/auth/vendor/register').send({
      businessName: 'Chattogram Tech',
      contactPerson: 'Salma Begum',
      email: 'salma@vendor.local',
      phone: '01812345678',
      password: 'Vendor@123456',
      district: 'Chattogram',
    });
    expect(reg2.status).toBe(201);

    // Vendor logs in while still pending -> cannot create product yet
    const vLogin = await vendorAgent.post('/api/v1/auth/vendor/login').send({
      email: 'karim@vendor.local',
      password: 'Vendor@123456',
    });
    expect(vLogin.status).toBe(200);

    // Admin logs in
    const aLogin = await adminAgent.post('/api/v1/auth/admin/login').send({
      email: 'superadmin@test.local',
      password: 'Admin@123456',
    });
    expect(aLogin.status).toBe(200);

    // Admin creates two categories
    const c1 = await adminAgent.post('/api/v1/categories').send({
      name: 'Handloom',
      nameBn: 'তাঁত',
      isFeatured: true,
    });
    expect(c1.status).toBe(201);
    categoryId = c1.body.data._id;

    const c2 = await adminAgent.post('/api/v1/categories').send({
      name: 'Electronics',
      nameBn: 'ইলেকট্রনিক্স',
      isFeatured: true,
    });
    expect(c2.status).toBe(201);
    cat2Id = c2.body.data._id;

    // Pending vendor blocked from creating product
    const blockedCreate = await vendorAgent.post('/api/v1/products/vendor').send({
      title: 'Blocked Draft Item',
      shortDescription: 'Should be blocked while vendor account is pending',
      description: 'Detailed description with at least twenty characters.',
      categoryId,
      priceType: 'fixed',
      price: 1000,
    });
    expect(blockedCreate.status).toBe(403);

    // Admin activates both vendors
    const act1 = await adminAgent.patch(`/api/v1/vendors/${vendorProfileId}/status`).send({
      status: 'active',
    });
    expect(act1.status).toBe(200);
    const act2 = await adminAgent.patch(`/api/v1/vendors/${reg2.body.data.vendorId}/status`).send({
      status: 'active',
    });
    expect(act2.status).toBe(200);
    await vendor2Agent.post('/api/v1/auth/vendor/login').send({
      email: 'salma@vendor.local',
      password: 'Vendor@123456',
    });
  });

  it('enforces vendor moderation gate, pendingRevision, admin-owned products, and cross-vendor isolation', async () => {
    // Active vendor creates a product and submits for review
    const createRes = await vendorAgent.post('/api/v1/products/vendor').send({
      title: 'Tangail Handloom Jamdani Saree',
      shortDescription: 'Authentic handwoven saree from Tangail weavers',
      description: 'Fine cotton handloom Jamdani saree crafted with traditional motifs.',
      categoryId,
      priceType: 'fixed',
      price: 5500,
      searchKeywords: ['jamdani', 'handloom', 'saree'],
      submitForReview: true,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('pending_review');
    vendorProductId = createRes.body.data._id;
    vendorProductSlug = createRes.body.data.slug;

    // Public catalog MUST NOT expose pending_review products
    const pubBefore = await guestAgent.get('/api/v1/products/public');
    expect(pubBefore.body.data.length).toBe(0);

    // Second vendor MUST NOT be able to edit vendor 1's product
    const crossEdit = await vendor2Agent.patch(`/api/v1/products/vendor/${vendorProductId}`).send({
      price: 1,
    });
    expect(crossEdit.status).toBe(403);

    // Vendor 1 tries to access admin moderation queue -> forbidden
    const vendorAdminTry = await vendorAgent.get('/api/v1/moderation/queue');
    expect(vendorAdminTry.status).toBe(403);

    // Admin approves vendor product
    const approveRes = await adminAgent
      .post(`/api/v1/moderation/${vendorProductId}/decision`)
      .send({ decision: 'approve' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    // Editing an approved product creates pendingRevision without altering live price
    const revRes = await vendorAgent.patch(`/api/v1/products/vendor/${vendorProductId}`).send({
      price: 6200,
    });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.hasPendingRevision).toBe(true);
    expect(revRes.body.data.price).toBe(5500);

    // Admin approves revision -> live price updates
    const revApprove = await adminAgent
      .post(`/api/v1/moderation/${vendorProductId}/decision`)
      .send({ decision: 'approve', approveRevision: true });
    expect(revApprove.status).toBe(200);
    expect(revApprove.body.data.price).toBe(6200);
    expect(revApprove.body.data.hasPendingRevision).toBe(false);

    // Admin publishes official admin-owned product in Electronics
    const adminProd = await adminAgent.post('/api/v1/products/admin').send({
      title: 'Solar 1200VA Pure Sine Inverter',
      shortDescription: 'High efficiency inverter for home backup in Bangladesh',
      description: 'Pure sine wave solar hybrid inverter with 24 month warranty.',
      categoryId: cat2Id,
      priceType: 'fixed',
      price: 18000,
      searchKeywords: ['solar', 'inverter', 'ups'],
      publishNow: true,
    });
    expect(adminProd.status).toBe(201);
    expect(adminProd.body.data.ownershipType).toBe('admin');
    adminProductId = adminProd.body.data._id;

    // Vendor 2 creates another Electronics product and admin approves it
    const v2Prod = await vendor2Agent.post('/api/v1/products/vendor').send({
      title: 'Dual Band Gigabit WiFi Router',
      shortDescription: 'Fast wireless router for Dhaka homes and offices',
      description: 'AX3000 dual band gigabit WiFi 6 router with wide coverage.',
      categoryId: cat2Id,
      priceType: 'fixed',
      price: 6500,
      searchKeywords: ['router', 'wifi', 'electronics'],
      submitForReview: true,
    });
    prodCat2Id = v2Prod.body.data._id;
    await adminAgent.post(`/api/v1/moderation/${prodCat2Id}/decision`).send({ decision: 'approve' });

    // Category deletion protection when products reference it
    const delCat = await adminAgent.delete(`/api/v1/categories/${categoryId}`);
    expect(delCat.status).toBe(409);

    // Public slug retrieval works for approved products
    const slugRes = await guestAgent.get(`/api/v1/products/slug/${vendorProductSlug}`);
    expect(slugRes.status).toBe(200);
    expect(slugRes.body.data.product.title).toContain('Tangail Handloom');
  });

  it('validates image uploads and rejects spoofed non-image files', async () => {
    const fakeRes = await vendorAgent
      .post('/api/v1/uploads/images')
      .attach('images', Buffer.from('not a real image executable'), {
        filename: 'evil.png',
        contentType: 'image/png',
      });
    expect(fakeRes.status).toBe(400);
  });

  it('tracks anonymous visitor behavior separately and personalizes recommendations differently per visitor', async () => {
    // Guest 1 explores Handloom + searches jamdani + views vendorProductId
    const g1RecBefore = await guestAgent.get('/api/v1/recommendations/home');
    expect(g1RecBefore.status).toBe(200);
    expect(g1RecBefore.body.data.mode).toBe('cold_start');

    const ev1 = await guestAgent.post('/api/v1/events/batch').send({
      events: [
        { eventId: 'g1-event-1', sessionId: 'session-guest-1', eventType: 'search', searchQuery: 'jamdani saree' },
        { eventId: 'g1-event-2', sessionId: 'session-guest-1', eventType: 'product_view', productId: vendorProductId, categoryId },
        { eventId: 'g1-event-3', sessionId: 'session-guest-1', eventType: 'category_view', categoryId },
      ],
    });
    expect(ev1.status).toBe(202);

    // Guest 2 explores Electronics + searches solar inverter
    const ev2 = await guest2Agent.post('/api/v1/events/batch').send({
      events: [
        { eventId: 'g2-event-1', sessionId: 'session-guest-2', eventType: 'search', searchQuery: 'solar inverter' },
        { eventId: 'g2-event-2', sessionId: 'session-guest-2', eventType: 'product_view', productId: adminProductId, categoryId: cat2Id },
        { eventId: 'g2-event-3', sessionId: 'session-guest-2', eventType: 'category_view', categoryId: cat2Id },
      ],
    });
    expect(ev2.status).toBe(202);

    const rec1 = await guestAgent.get('/api/v1/recommendations/home');
    const rec2 = await guest2Agent.get('/api/v1/recommendations/home');
    expect(rec1.body.data.mode).toBe('personalized');
    expect(rec2.body.data.mode).toBe('personalized');

    // Guest 1's top electronics vs handloom score differs from Guest 2's top
    expect(rec1.body.data.products[0]._id).not.toBe(rec2.body.data.products[0]._id);

    // Privacy opt-out disables personalization
    await guestAgent.patch('/api/v1/events/privacy').send({ trackingOptOut: true });
    const recOptOut = await guestAgent.get('/api/v1/recommendations/home');
    expect(recOptOut.body.data.mode).toBe('cold_start');

    // Reset clears profile
    await guestAgent.post('/api/v1/events/reset');
    const privAfter = await guestAgent.get('/api/v1/events/privacy');
    expect(privAfter.body.data.signalCount).toBe(0);
  });

  it('supports anonymous inquiries, guest/admin Socket.IO live chat, public no-account submission with 2-month expiry, and Steadfast/Pathao courier status', async () => {
    // Public seller submits product WITHOUT any account (Facebook Marketplace style)
    const pubSubmit = await guestAgent.post('/api/v1/products/public-submit').send({
      sellerName: 'Rafiqul Islam',
      sellerMobile: '01755443322',
      sellerWhatsapp: '01755443322',
      sellerEmail: 'rafiq@example.com',
      sellerMessenger: 'm.me/rafiqul',
      locationDistrict: 'Dhaka',
      title: 'Used Study Table Solid Segun Wood',
      categoryId,
      condition: 'good',
      listingType: 'sell',
      priceType: 'fixed',
      price: 4500,
      description: 'Well-maintained wooden study desk in Dhanmondi, solid condition.',
      images: [{ url: '/uploads/seed/table.webp', isMain: true }],
    });
    expect(pubSubmit.status).toBe(201);
    expect(pubSubmit.body.data.status).toBe('pending_review');
    expect(pubSubmit.body.data.sellerInfo.name).toBe('Rafiqul Islam');
    const submittedId = pubSubmit.body.data._id;

    // Admin inspects full product details in moderation queue
    const modDetail = await adminAgent.get(`/api/v1/moderation/${submittedId}`);
    expect(modDetail.status).toBe(200);
    expect(modDetail.body.data.product.sellerInfo.mobile).toBe('+8801755443322');

    // Admin approves -> listing gets 2-month automatic expiresAt
    const modApprove = await adminAgent
      .post(`/api/v1/moderation/${submittedId}/decision`)
      .send({ decision: 'approve' });
    expect(modApprove.status).toBe(200);
    expect(modApprove.body.data.status).toBe('approved');
    expect(modApprove.body.data.expiresAt).toBeTruthy();

    // Guest submits inquiry without login
    const inqRes = await guestAgent.post('/api/v1/inquiries').send({
      productId: vendorProductId,
      customerName: 'Nadia Rahman',
      customerPhone: '01799887766',
      message: 'Is this available in Sylhet?',
    });
    expect(inqRes.status).toBe(201);

    // Vendor sees own inquiry; vendor 2 does NOT
    const v1Inq = await vendorAgent.get('/api/v1/inquiries');
    const v2Inq = await vendor2Agent.get('/api/v1/inquiries');
    expect(v1Inq.body.data.length).toBe(1);
    expect(v2Inq.body.data.length).toBe(0);

    // Guest starts live chat (Admin-only live chat architecture)
    const convRes = await guestAgent.post('/api/v1/conversations/start').send({
      productId: vendorProductId,
    });
    expect(convRes.status).toBe(201);
    const convId = convRes.body.data.conversation._id;
    expect(convRes.body.data.conversation.ownershipType).toBe('admin');

    // Guest 2 MUST NOT access Guest 1's conversation
    const g2Access = await guest2Agent.get(`/api/v1/conversations/guest/${convId}/messages`);
    expect(g2Access.status).toBe(403);

    // Vendor MUST NOT access Admin-only live chat portal
    const v2ChatAccess = await vendor2Agent.get(`/api/v1/conversations/portal/${convId}/messages`);
    expect(v2ChatAccess.status).toBe(403);

    // Socket.IO realtime exchange between Guest 1 and Admin
    const guestCookies = (guestAgent as any).jar?.getCookies?.({ domain: '127.0.0.1', path: '/' }) || [];
    const cookieHeader = guestCookies.map((c: any) => `${c.name}=${c.value}`).join('; ');

    const aTokenRes = await adminAgent.post('/api/v1/auth/admin/login').send({
      email: 'superadmin@test.local',
      password: 'Admin@123456',
    });
    const adminToken = aTokenRes.body.data.accessToken;

    const guestSock = ioClient(baseUrl, {
      extraHeaders: cookieHeader ? { Cookie: cookieHeader } : {},
      transports: ['websocket'],
    });
    const adminSock = ioClient(baseUrl, {
      auth: { token: adminToken },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise<void>((resolve) => guestSock.on('connect', () => resolve())),
      new Promise<void>((resolve) => adminSock.on('connect', () => resolve())),
    ]);

    await new Promise<void>((resolve) => {
      guestSock.emit('conversation:join', { conversationId: convId }, (ack: any) => {
        expect(ack.ok).toBe(true);
        resolve();
      });
    });

    await new Promise<void>((resolve) => {
      adminSock.emit('conversation:join', { conversationId: convId }, (ack: any) => {
        expect(ack.ok).toBe(true);
        resolve();
      });
    });

    const receivedByAdmin = new Promise<any>((resolve) => {
      adminSock.once('message:new', (msg: any) => resolve(msg));
    });

    guestSock.emit('message:send', {
      conversationId: convId,
      clientMessageId: 'msg-g1-1',
      body: 'Hello Admin, can you deliver to Mirpur?',
    });

    const delivered = await receivedByAdmin;
    expect(delivered.body).toContain('Mirpur');

    guestSock.disconnect();
    adminSock.disconnect();

    // Courier status honestly reports Steadfast & Pathao readiness when credentials absent
    const courierStatus = await adminAgent.get('/api/v1/couriers/status');
    expect(courierStatus.status).toBe(200);
    expect(courierStatus.body.data.configured).toBe(false);
    expect(courierStatus.body.data.providers.steadfast.configured).toBe(false);
    expect(courierStatus.body.data.providers.pathao.configured).toBe(false);

    const courierDispatch = await adminAgent.post('/api/v1/couriers/shipments').send({
      idempotencyKey: 'test-ship-1',
      recipientName: 'Test Buyer',
      recipientPhone: '01711111111',
      recipientAddress: 'House 10, Road 5, Dhanmondi',
      recipientDistrict: 'Dhaka',
    });
    expect(courierDispatch.status).toBe(503);
  });
});
