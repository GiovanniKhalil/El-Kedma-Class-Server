import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  type AccountRecord,
  type ChurchDbState,
  dbStore,
  formatArabicDateLabel,
  formatArabicMonthLabel,
  getTodayLocalIsoDate,
  hashPasswordNode,
  hashPasswordSyncCompat,
  loadInitialSeed,
  parseArabicDateToIso,
  type ServantRecord,
  type StudentRecord,
  type UserRole,
  verifyAccountPassword,
  verifySessionToken,
  type VisitationStatus,
  type WeeklyVisitationRecord,
  type MonthlyVisitationScheduleRecord,
} from './server/dbStore.js';
const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'ss_session_v1';
const STATELESS_SESSION_SECRET =
  process.env.SESSION_SECRET || 'el-kedma-archangel-michael-secret-2026';

interface StatelessSessionPayload {
  userId: string;
  accountId?: string;
  username: string;
  role: UserRole;
  userType?: 'servant' | 'student';
  name?: string;
  exp: number;
}

function signStatelessSessionToken(account: AccountRecord, ttlDays = 14): string {
  const fullPayload: StatelessSessionPayload = {
    userId: account.id,
    accountId: account.id,
    username: account.username,
    role: account.role,
    userType: account.userType,
    name: account.name,
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', STATELESS_SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyStatelessSessionToken(token?: string | null): StatelessSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length === 2) {
    const [data, sig] = parts;
    if (data && sig) {
      const expectedSig = crypto
        .createHmac('sha256', STATELESS_SESSION_SECRET)
        .update(data)
        .digest('base64url');
      if (
        sig.length === expectedSig.length &&
        crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
      ) {
        try {
          const parsed = JSON.parse(
            Buffer.from(data, 'base64url').toString('utf-8')
          ) as Partial<StatelessSessionPayload>;
          const resolvedId = parsed.userId || parsed.accountId;
          if (resolvedId && typeof parsed.exp === 'number' && parsed.exp > Date.now()) {
            return {
              userId: resolvedId,
              accountId: resolvedId,
              username: typeof parsed.username === 'string' ? parsed.username : '',
              role: (parsed.role as UserRole) || 'student',
              userType: parsed.userType,
              name: typeof parsed.name === 'string' ? parsed.name : undefined,
              exp: parsed.exp,
            };
          }
        } catch {
          // Fall through to legacy verification
        }
      }
    }
  }

  // Backward compatibility for legacy tokens issued via dbStore.ts
  const legacy = verifySessionToken(token);
  if (legacy?.accountId) {
    return {
      userId: legacy.accountId,
      accountId: legacy.accountId,
      username: '',
      role: legacy.role,
      userType: legacy.userType,
      exp: legacy.exp,
    };
  }
  return null;
}

interface AuthedRequest extends Request {
  authAccount?: AccountRecord;
}

// Connected SSE clients (each client associated with an accountId for role-projected updates or ping)
interface SseClient {
  id: string;
  accountId: string;
  res: Response;
}

const sseClients = new Map<string, SseClient>();

function broadcastStateUpdate(revision: number, updatedAt: string) {
  const payload = JSON.stringify({ type: 'state_updated', revision, updatedAt });
  for (const [clientId, client] of sseClients.entries()) {
    try {
      client.res.write(`event: state_updated\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(clientId);
    }
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(part.slice(0, idx).trim());
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

function extractTokenFromRequest(req: Request, allowQueryToken = true): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (bearerMatch && bearerMatch[1].trim()) {
      return bearerMatch[1].trim();
    }
  }

  const sessionHeader = req.headers['x-session-token'];
  if (typeof sessionHeader === 'string' && sessionHeader.trim()) {
    return sessionHeader.trim();
  }
  if (Array.isArray(sessionHeader)) {
    const firstValid = sessionHeader.find((val) => typeof val === 'string' && val.trim());
    if (firstValid) return firstValid.trim();
  }

  if (allowQueryToken && typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }

  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }

  return null;
}

function setSessionCookie(res: Response, req: Request, token: string) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';
  const maxAge = 14 * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAge}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response, req: Request) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function resolveAuthenticatedAccount(req: Request, allowQueryToken = true): AccountRecord | null {
  const token = extractTokenFromRequest(req, allowQueryToken);
  if (!token) return null;
  const payload = verifyStatelessSessionToken(token);
  if (!payload) return null;

  const account =
    dbStore.getAccountById(payload.userId) ||
    (payload.username ? dbStore.getAccountByUsername(payload.username) : undefined);
  if (account) return account;

  // On Vercel serverless, ephemeral /tmp storage may cold-start without hydrated non-seed accounts.
  // Reconstruct the authenticated account directly from the HMAC-verified token claims.
  if (process.env.VERCEL && payload.userId) {
    const resolvedUserType: 'servant' | 'student' =
      payload.userType || (payload.role === 'student' ? 'student' : 'servant');
    const nowIso = new Date().toISOString();
    return {
      id: payload.userId,
      userType: resolvedUserType,
      name: payload.name || payload.username || 'مستخدم مسجل',
      role: payload.role,
      username: payload.username || payload.userId,
      password: '••••••••',
      isTemporaryPassword: false,
      mustChangePassword: false,
      registeredPhone: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const account = resolveAuthenticatedAccount(req);
  if (!account) {
    res.status(401).json({ error: 'يجب تسجيل الدخول أولاً للوصول إلى البيانات' });
    return;
  }
  req.authAccount = account;
  next();
}

function requireServant(req: AuthedRequest, res: Response, next: NextFunction) {
  const account = req.authAccount;
  if (
    !account ||
    (account.role !== 'servant' &&
      account.role !== 'assistant_head' &&
      account.role !== 'head_servant')
  ) {
    res.status(403).json({ error: 'غير مصرح: هذه العملية متاحة للخدام فقط' });
    return;
  }
  next();
}

function requireHeadOrAssistant(req: AuthedRequest, res: Response, next: NextFunction) {
  const account = req.authAccount;
  if (
    !account ||
    (account.role !== 'head_servant' && account.role !== 'assistant_head')
  ) {
    res.status(403).json({
      error: 'غير مصرح: هذه العملية متاحة حصرياً لأمين الفصل ومساعد أمين الفصل',
    });
    return;
  }
  next();
}

// Lightweight sliding-window rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function commitAndBroadcast(
  actor: AccountRecord,
  updater: (prev: ChurchDbState) => ChurchDbState
): ReturnType<typeof dbStore.getProjectedStateForAccount> {
  const committed = dbStore.commit(updater);
  broadcastStateUpdate(committed.revision, committed.updatedAt);
  const freshActor = committed.accounts.find((a) => a.id === actor.id) || actor;
  return dbStore.getProjectedStateForAccount(freshActor);
}

let lastExplicitResetAtMs = 0;

function resolveFirebaseConfigIds(): { projectId: string; databaseId: string } {
  const fallback = {
    projectId: process.env.FIREBASE_PROJECT_ID || 'future-timing-2lxdt',
    databaseId:
      process.env.FIREBASE_DATABASE_ID || 'ai-studio-3ea077db-d23f-4818-859e-747af3d40896',
  };
  try {
    const cfgUrl = new URL('./firebase-applet-config.json', import.meta.url);
    if (fs.existsSync(cfgUrl)) {
      const parsed = JSON.parse(fs.readFileSync(cfgUrl, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      return {
        projectId: parsed.projectId || fallback.projectId,
        databaseId: parsed.firestoreDatabaseId || fallback.databaseId,
      };
    }
  } catch {
    // Use fallback identifiers
  }
  return fallback;
}

interface FirestoreRestDoc {
  name?: string;
  createTime?: string;
  updateTime?: string;
  fields?: Record<
    string,
    {
      stringValue?: string;
      booleanValue?: boolean;
      timestampValue?: string;
    }
  >;
}

function normalizeIsoTimestamp(val: unknown, fallbackIso: string): string {
  if (typeof val === 'string' && val.trim()) {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? fallbackIso : new Date(ms).toISOString();
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds?: unknown }).seconds);
    if (!Number.isNaN(secs)) {
      return new Date(secs * 1000).toISOString();
    }
  }
  return fallbackIso;
}

async function syncAccountsFromFirestoreWithToken(firebaseIdToken?: unknown): Promise<void> {
  if (typeof firebaseIdToken !== 'string' || firebaseIdToken.trim().length < 20) {
    return;
  }

  const { projectId, databaseId } = resolveFirebaseConfigIds();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/accounts?pageSize=300`;

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${firebaseIdToken.trim()}`,
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return;

    const payload = (await response.json()) as { documents?: FirestoreRestDoc[] };
    const docs = Array.isArray(payload.documents) ? payload.documents : [];
    if (docs.length === 0) return;

    const nowIso = new Date().toISOString();
    const remoteAccounts: AccountRecord[] = [];

    for (const docItem of docs) {
      const fields = docItem.fields || {};
      const docIdFromName = docItem.name ? docItem.name.split('/').pop() || '' : '';
      const id = (fields.id?.stringValue || docIdFromName).trim();
      const username = (fields.username?.stringValue || '').trim().toLowerCase();
      const passwordHash = (fields.passwordHash?.stringValue || '').trim();
      if (!id || !username) continue;

      const maskedCompat = hashPasswordSyncCompat('••••••••', id);
      const hasRealHash =
        passwordHash.startsWith('sha256:') &&
        passwordHash.length >= 32 &&
        passwordHash !== maskedCompat;
      if (!hasRealHash) continue;

      const rawRole = fields.role?.stringValue as UserRole | undefined;
      const role: UserRole =
        rawRole === 'head_servant' ||
        rawRole === 'assistant_head' ||
        rawRole === 'servant' ||
        rawRole === 'student'
          ? rawRole
          : 'student';
      const userType: 'servant' | 'student' =
        fields.userType?.stringValue === 'servant' ? 'servant' : 'student';

      remoteAccounts.push({
        id,
        userType,
        name: (fields.name?.stringValue || username).trim(),
        role,
        username,
        password: '••••••••',
        passwordHash,
        isTemporaryPassword: Boolean(fields.isTemporaryPassword?.booleanValue),
        mustChangePassword: Boolean(fields.mustChangePassword?.booleanValue),
        registeredPhone: (fields.registeredPhone?.stringValue || '').trim(),
        createdAt:
          fields.createdAt?.timestampValue ||
          fields.createdAt?.stringValue ||
          docItem.createTime ||
          nowIso,
        updatedAt:
          fields.updatedAt?.timestampValue ||
          fields.updatedAt?.stringValue ||
          docItem.updateTime ||
          nowIso,
      });
    }

    if (remoteAccounts.length === 0) return;

    const current = dbStore.getState();
    const isColdSeed = current.revision <= 1;

    if (isColdSeed) {
      dbStore.commit((prev) => ({
        ...prev,
        accounts: remoteAccounts,
      }));
      return;
    }

    let changed = false;
    const remoteById = new Map(remoteAccounts.map((acc) => [acc.id, acc]));
    const updatedExisting = current.accounts.map((localAcc) => {
      const remoteAcc = remoteById.get(localAcc.id);
      if (!remoteAcc) return localAcc;
      const localMs = Date.parse(localAcc.updatedAt || '') || 0;
      const remoteMs = Date.parse(remoteAcc.updatedAt || '') || 0;
      if (remoteMs > localMs && remoteAcc.passwordHash !== localAcc.passwordHash) {
        changed = true;
        return {
          ...remoteAcc,
          temporaryPasswordString: remoteAcc.isTemporaryPassword
            ? localAcc.temporaryPasswordString
            : undefined,
        };
      }
      if (remoteMs > localMs && remoteAcc.username !== localAcc.username) {
        changed = true;
        return {
          ...localAcc,
          username: remoteAcc.username,
          name: remoteAcc.name,
          role: remoteAcc.role,
          registeredPhone: remoteAcc.registeredPhone,
          updatedAt: remoteAcc.updatedAt,
        };
      }
      return localAcc;
    });

    const existingIds = new Set(current.accounts.map((a) => a.id));
    const newlyAdded = remoteAccounts.filter((r) => !existingIds.has(r.id));
    if (newlyAdded.length > 0) changed = true;

    if (changed) {
      dbStore.commit((prev) => ({
        ...prev,
        accounts: [...newlyAdded, ...updatedExisting],
      }));
    }
  } catch {
    // Graceful fallback to local dbStore if Firestore REST is unreachable
  }
}

function formatDateTimeLabel(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Keep SSE connections alive with periodic heartbeats
  if (!process.env.VERCEL) {
    setInterval(() => {
      for (const [clientId, client] of sseClients.entries()) {
        try {
          client.res.write(': ping\n\n');
        } catch {
          sseClients.delete(clientId);
        }
      }
    }, 20_000);
  }

  // ==================== HEALTH ====================
  app.get('/api/health', (_req, res) => {
    const state = dbStore.getState();
    res.json({
      ok: true,
      revision: state.revision,
      updatedAt: state.updatedAt,
      activeClients: sseClients.size,
    });
  });

  // ==================== AUTH ROUTES ====================
  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const state = dbStore.getState();
    res.json({
      ok: true,
      initialized: true,
      needsBootstrap: false,
      totalAccounts: state.accounts.length,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`login:${clientIp}`, 40, 60_000)) {
      res.status(429).json({
        success: false,
        error: 'تم تجاوز عدد محاولات تسجيل الدخول المسموح بها، يرجى الانتظار دقيقة',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!username || !password) {
      res.status(400).json({
        success: false,
        error: 'يرجى إدخال اسم المستخدم وكلمة المرور',
      });
      return;
    }

    await syncAccountsFromFirestoreWithToken(req.body?.firebaseIdToken);

    const account = dbStore.getAccountByUsername(username);
    if (!account) {
      res.status(401).json({
        success: false,
        error: 'اسم المستخدم غير صحيح أو غير مسجل في الخدمة',
      });
      return;
    }

    const valid = verifyAccountPassword(password, account);
    if (!valid) {
      res.status(401).json({
        success: false,
        error: 'كلمة المرور غير صحيحة، يرجى التأكد وإعادة المحاولة',
      });
      return;
    }

    // Upgrade legacy sync hashes to Node crypto SHA-256 on successful login
    let activeAccount = account;
    if (!account.passwordHash || account.passwordHash.startsWith('sha256:srv_')) {
      const upgradedHash = hashPasswordNode(password);
      const next = dbStore.commit((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === account.id
            ? {
                ...a,
                password: '••••••••',
                passwordHash: upgradedHash,
                updatedAt: new Date().toISOString(),
              }
            : a
        ),
      }));
      activeAccount = next.accounts.find((a) => a.id === account.id) || account;
    }

    const token = signStatelessSessionToken(activeAccount);
    setSessionCookie(res, req, token);

    const projected = dbStore.getProjectedStateForAccount(activeAccount);
    res.json({
      success: true,
      token,
      requirePasswordChange: Boolean(activeAccount.mustChangePassword),
      account: projected.currentAccount,
      state: projected,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(res, req);
    res.json({ success: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const account = resolveAuthenticatedAccount(req);
    if (!account) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const projected = dbStore.getProjectedStateForAccount(account);
    res.json({
      authenticated: true,
      account: projected.currentAccount,
      state: projected,
    });
  });

  // Safe unauthenticated lookup for LoginPage badge & forgot-password phone hint (no sensitive list exposure)
  app.post('/api/auth/lookup-recovery', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`lookup:${clientIp}`, 80, 60_000)) {
      res.status(429).json({ found: false });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    if (!username || username.length < 2) {
      res.json({ found: false });
      return;
    }
    await syncAccountsFromFirestoreWithToken(req.body?.firebaseIdToken);
    const account = dbStore.getAccountByUsername(username);
    if (!account) {
      res.json({ found: false });
      return;
    }
    const cleanPhone = (account.registeredPhone || '').replace(/\s+/g, '');
    res.json({
      found: true,
      username: account.username,
      name: account.name,
      userType: account.userType,
      role: account.role,
      isTemporaryPassword: Boolean(account.isTemporaryPassword),
      phoneLast4: cleanPhone.slice(-4),
    });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (newPassword.length < 4) {
      res.status(400).json({ success: false, error: 'يجب ألا تقل كلمة المرور عن 4 أحرف أو أرقام' });
      return;
    }

    const newHash = hashPasswordNode(newPassword);
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === actor.id
          ? {
              ...a,
              password: '••••••••',
              passwordHash: newHash,
              isTemporaryPassword: false,
              temporaryPasswordString: undefined,
              mustChangePassword: false,
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    }));

    res.json({ success: true, passwordHash: newHash, state: projected });
  });

  app.post('/api/auth/reset-password-phone', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(`reset:${clientIp}`, 20, 60_000)) {
      res.status(429).json({ success: false, error: 'يرجى الانتظار قليلاً قبل إعادة المحاولة' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().replace(/\s+/g, '') : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    await syncAccountsFromFirestoreWithToken(req.body?.firebaseIdToken);

    const account = dbStore.getAccountByUsername(username);
    if (!account) {
      res.status(404).json({ success: false, error: 'اسم المستخدم غير مسجل' });
      return;
    }

    const cleanReg = (account.registeredPhone || '').replace(/\s+/g, '');
    if (!phone || !cleanReg || (cleanReg !== phone && !cleanReg.endsWith(phone))) {
      res.status(400).json({ success: false, error: 'رقم التليفون غير مطابق للرقم المسجل بالحساب' });
      return;
    }

    if (newPassword.length < 4) {
      res.status(400).json({ success: false, error: 'يجب ألا تقل كلمة المرور عن 4 أحرف أو أرقام' });
      return;
    }

    const newHash = hashPasswordNode(newPassword);
    const committed = dbStore.commit((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === account.id
          ? {
              ...a,
              password: '••••••••',
              passwordHash: newHash,
              isTemporaryPassword: false,
              temporaryPasswordString: undefined,
              mustChangePassword: false,
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    }));
    broadcastStateUpdate(committed.revision, committed.updatedAt);

    res.json({ success: true });
  });

  // ==================== STATE & REAL-TIME SSE ====================
  app.get('/api/state', requireAuth, (req: AuthedRequest, res) => {
    const fresh = dbStore.getAccountById(req.authAccount!.id) || req.authAccount!;
    res.json({ state: dbStore.getProjectedStateForAccount(fresh) });
  });

  app.get('/api/events', (req, res) => {
    const account = resolveAuthenticatedAccount(req, true);
    if (!account) {
      res.status(401).json({ error: 'Unauthorized SSE connection' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const clientId = `${account.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sseClients.set(clientId, { id: clientId, accountId: account.id, res });

    const current = dbStore.getState();
    res.write(
      `event: connected\ndata: ${JSON.stringify({
        type: 'connected',
        revision: current.revision,
        updatedAt: current.updatedAt,
      })}\n\n`
    );

    req.on('close', () => {
      sseClients.delete(clientId);
    });
  });

  // ==================== ADMIN ACCOUNT MANAGEMENT ====================
  app.post('/api/accounts', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const cleanUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const userType: 'servant' | 'student' = body.userType === 'servant' ? 'servant' : 'student';
    const rawRole = body.role as UserRole;
    const resolvedRole: UserRole =
      userType === 'student'
        ? 'student'
        : rawRole === 'head_servant' || rawRole === 'assistant_head' || rawRole === 'servant'
        ? rawRole
        : 'servant';
    const registeredPhone = typeof body.registeredPhone === 'string' ? body.registeredPhone.trim() : '';
    const rawPass =
      (typeof body.temporaryPasswordString === 'string' && body.temporaryPasswordString.trim()) ||
      (typeof body.password === 'string' && body.password !== '••••••••' && body.password.trim()) ||
      'Mikhail@123';

    if (!name || cleanUsername.length < 2) {
      res.status(400).json({ error: 'الاسم واسم المستخدم (حرفان على الأقل) مطلوبان' });
      return;
    }

    const existing = dbStore.getState().accounts.find((a) => a.username.toLowerCase() === cleanUsername);
    if (existing) {
      res.status(409).json({ error: 'اسم المستخدم هذا مستخدم بالفعل لحساب آخر' });
      return;
    }

    const newId =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim()
        : userType === 'servant'
        ? `srv-${Date.now()}`
        : `std-${Date.now()}`;

    if (dbStore.getState().accounts.some((a) => a.id === newId)) {
      res.status(409).json({ error: 'معرف الحساب مستخدم بالفعل' });
      return;
    }

    const now = new Date().toISOString();
    const newHash = hashPasswordNode(rawPass);
    const newAccount: AccountRecord = {
      id: newId,
      userType,
      name,
      role: resolvedRole,
      username: cleanUsername,
      password: '••••••••',
      passwordHash: newHash,
      isTemporaryPassword: body.isTemporaryPassword !== false,
      temporaryPasswordString: body.isTemporaryPassword === false ? undefined : rawPass,
      mustChangePassword: body.mustChangePassword !== false,
      registeredPhone: registeredPhone || '01000000000',
      createdAt: now,
      updatedAt: now,
    };

    const projected = commitAndBroadcast(actor, (prev) => {
      const nextAccounts = [newAccount, ...prev.accounts];
      if (userType === 'student') {
        const linkedStudent: StudentRecord = {
          id: newId,
          name,
          grade: 'first_primary',
          academicYear: 'السنة الأولى (أولى ابتدائي)',
          gender: 'boy',
          className: 'فصل الملاك ميخائيل - أولى ابتدائي',
          birthDate: '2019-01-01',
          age: 7,
          avatarUrl: '',
          parentPhone: registeredPhone || '01000000000',
          motherPhone: '',
          address: 'المعراج العلوي - المعادي',
          deaconOrChoir: 'لا يوجد',
          baptismDate: '',
          servantInCharge: prev.servants[0]?.name || 'خادم الأسرة',
          healthNotes: '',
          spiritualNotes: '',
          totalPoints: 0,
          grades: {
            memoryVerse: 0,
            bibleQuiz: 0,
            behavior: 0,
            activities: 0,
            attendanceRate: 0,
          },
          pointsHistory: [],
          recentAttendance: [],
        };
        return {
          ...prev,
          accounts: nextAccounts,
          students: [linkedStudent, ...prev.students],
        };
      } else {
        const linkedServant: ServantRecord = {
          id: newId,
          name,
          role: resolvedRole,
          title:
            resolvedRole === 'head_servant'
              ? 'خادم بأسرة الملاك ميخائيل (أمين الفصل)'
              : resolvedRole === 'assistant_head'
              ? 'خادم بأسرة الملاك ميخائيل (مساعد أمين الفصل)'
              : 'خادم بأسرة الملاك ميخائيل',
          assignedGrade: 'both',
          phone: registeredPhone || '01000000000',
          email: '',
          avatarUrl: '',
          jobOrCollege: '',
          confessionFather: '',
          address: 'المعراج العلوي - المعادي',
        };
        return {
          ...prev,
          accounts: nextAccounts,
          servants: [...prev.servants, linkedServant],
        };
      }
    });

    const createdAccount = projected.accounts.find((a) => a.id === newId);
    res.status(201).json({
      success: true,
      passwordHash: newHash,
      account: createdAccount ? { ...createdAccount, passwordHash: newHash } : undefined,
      state: projected,
    });
  });

  app.patch('/api/accounts/:id/username', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const targetId = req.params.id;
    const newUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';

    if (!newUsername || newUsername.length < 2 || newUsername.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(newUsername)) {
      res.status(400).json({
        error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
      });
      return;
    }

    const st = dbStore.getState();
    const target = st.accounts.find((a) => a.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'الحساب غير موجود' });
      return;
    }

    if (target.role === 'head_servant' && actor.role !== 'head_servant') {
      res.status(403).json({
        error: 'غير مصرح: تعديل اسم المستخدم لحساب أمين الفصل متاح لأمين الفصل فقط',
      });
      return;
    }

    const conflict = st.accounts.some((a) => a.id !== targetId && a.username.toLowerCase() === newUsername);
    if (conflict) {
      res.status(409).json({ error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' });
      return;
    }

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === targetId ? { ...a, username: newUsername, updatedAt: new Date().toISOString() } : a
      ),
    }));

    res.json({ success: true, state: projected });
  });

  app.post('/api/accounts/:id/temp-password', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const targetId = req.params.id;
    const st = dbStore.getState();
    const target = st.accounts.find((a) => a.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'الحساب غير موجود' });
      return;
    }

    const randomCode = Math.floor(100 + Math.random() * 900);
    const tempPassword = `Mikhail@${randomCode}`;
    const newHash = hashPasswordNode(tempPassword);

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === targetId
          ? {
              ...a,
              password: '••••••••',
              passwordHash: newHash,
              temporaryPasswordString: tempPassword,
              isTemporaryPassword: true,
              mustChangePassword: true,
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    }));

    const updatedAccount = projected.accounts.find((a) => a.id === targetId);
    res.json({
      success: true,
      tempPassword,
      passwordHash: newHash,
      account: updatedAccount ? { ...updatedAccount, passwordHash: newHash } : undefined,
      state: projected,
    });
  });

  // ==================== STUDENTS ROUTES ====================
  app.post('/api/students', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const parentPhone = typeof body.parentPhone === 'string' ? body.parentPhone.trim() : '';

    if (!name || !parentPhone) {
      res.status(400).json({ error: 'يرجى إدخال اسم المخدوم ورقم هاتف ولي الأمر' });
      return;
    }

    const st = dbStore.getState();
    const newId =
      typeof body.id === 'string' && body.id.trim() && !st.students.some((s) => s.id === body.id)
        ? body.id.trim()
        : `std-${Date.now()}`;

    const grade = body.grade === 'second_primary' ? 'second_primary' : 'first_primary';
    const gender = body.gender === 'girl' ? 'girl' : 'boy';
    const birthDate = typeof body.birthDate === 'string' ? body.birthDate.trim() : '';
    let age = grade === 'second_primary' ? 8 : 7;
    if (birthDate) {
      const bYear = parseInt(birthDate.split('-')[0], 10);
      if (!isNaN(bYear) && bYear > 1990 && bYear <= new Date().getFullYear()) {
        age = Math.min(20, Math.max(3, new Date().getFullYear() - bYear));
      }
    }

    const avatarValue = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';

    const newStudent: StudentRecord = {
      id: newId,
      name,
      grade,
      academicYear:
        grade === 'first_primary'
          ? 'السنة الأولى (أولى ابتدائي)'
          : 'السنة الثانية (ثانية ابتدائي)',
      gender,
      className:
        (typeof body.className === 'string' && body.className.trim()) ||
        (grade === 'first_primary'
          ? 'فصل أولى - الملاك ميخائيل'
          : 'فصل ثانية - الملاك ميخائيل'),
      birthDate,
      age,
      avatarUrl: avatarValue,
      parentPhone,
      motherPhone: typeof body.motherPhone === 'string' ? body.motherPhone.trim() : '',
      address:
        (typeof body.address === 'string' && body.address.trim()) || 'المعراج العلوي - المعادي',
      deaconOrChoir: body.deaconOrChoir || 'لا يوجد',
      baptismDate: typeof body.baptismDate === 'string' ? body.baptismDate.trim() : '',
      servantInCharge:
        (typeof body.servantInCharge === 'string' && body.servantInCharge.trim()) ||
        st.servants[0]?.name ||
        'خادم الأسرة',
      healthNotes: typeof body.healthNotes === 'string' ? body.healthNotes.trim() : '',
      spiritualNotes: typeof body.spiritualNotes === 'string' ? body.spiritualNotes.trim() : '',
      totalPoints: 0,
      grades: {
        memoryVerse: 0,
        bibleQuiz: 0,
        behavior: 0,
        activities: 0,
        attendanceRate: 0,
      },
      pointsHistory: [],
      recentAttendance: [],
    };

    const baseUsername =
      (typeof body.username === 'string' && body.username.trim().toLowerCase()) ||
      `std.${parentPhone.slice(-4) || Math.floor(1000 + Math.random() * 9000)}`;
    const cleanUsername = st.accounts.some((a) => a.username.toLowerCase() === baseUsername)
      ? `${baseUsername}.${String(Date.now()).slice(-4)}`
      : baseUsername;
    const tempPass =
      (typeof body.temporaryPassword === 'string' && body.temporaryPassword.trim()) ||
      'Student@2026';

    const now = new Date().toISOString();
    const newAccount: AccountRecord = {
      id: newId,
      userType: 'student',
      name,
      role: 'student',
      username: cleanUsername,
      password: '••••••••',
      passwordHash: hashPasswordNode(tempPass),
      isTemporaryPassword: true,
      temporaryPasswordString: tempPass,
      mustChangePassword: true,
      registeredPhone: parentPhone,
      createdAt: now,
      updatedAt: now,
    };

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.some((s) => s.id === newId) ? prev.students : [newStudent, ...prev.students],
      accounts: prev.accounts.some((a) => a.id === newId) ? prev.accounts : [newAccount, ...prev.accounts],
    }));

    const createdAccount = projected.accounts.find((a) => a.id === newId);
    res.status(201).json({
      success: true,
      student: newStudent,
      account: createdAccount ? { ...createdAccount, passwordHash: newAccount.passwordHash } : undefined,
      state: projected,
    });
  });

  app.put('/api/students/:id', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const studentId = req.params.id;
    const body = req.body as Partial<StudentRecord> & { username?: string };
    const { username: rawUsername, ...studentPayload } = body || {};

    if (!studentPayload || typeof studentPayload.name !== 'string' || !studentPayload.name.trim()) {
      res.status(400).json({ error: 'بيانات المخدوم غير مكتملة' });
      return;
    }

    const st = dbStore.getState();
    const existingStudent = st.students.find((s) => s.id === studentId);
    if (!existingStudent) {
      res.status(404).json({ error: 'المخدوم غير موجود' });
      return;
    }

    let nextUsername: string | undefined;
    if (typeof rawUsername === 'string') {
      if (actor.role !== 'head_servant' && actor.role !== 'assistant_head') {
        res.status(403).json({
          error: 'غير مصرح: تعديل اسم المستخدم متاح لأمين ومساعد أمين الفصل فقط',
        });
        return;
      }
      const cleanUser = rawUsername.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        res.status(400).json({
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        });
        return;
      }
      const conflict = st.accounts.some((a) => a.id !== studentId && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        res.status(409).json({ error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' });
        return;
      }
      nextUsername = cleanUser;
    }

    const nextGrade =
      studentPayload.grade === 'second_primary'
        ? 'second_primary'
        : studentPayload.grade === 'first_primary'
        ? 'first_primary'
        : existingStudent.grade;

    const nextBirthDate =
      typeof studentPayload.birthDate === 'string'
        ? studentPayload.birthDate.trim()
        : existingStudent.birthDate;
    let nextAge = Number(studentPayload.age ?? existingStudent.age) || existingStudent.age || 7;
    if (nextBirthDate) {
      const bYear = parseInt(nextBirthDate.split('-')[0], 10);
      if (!isNaN(bYear) && bYear > 1990 && bYear <= new Date().getFullYear()) {
        nextAge = Math.min(20, Math.max(3, new Date().getFullYear() - bYear));
      }
    }

    const clampScore = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : fallback;
    };

    const mergedStudent: StudentRecord = {
      ...existingStudent,
      ...studentPayload,
      id: studentId,
      name: studentPayload.name.trim(),
      grade: nextGrade,
      academicYear:
        nextGrade === 'first_primary'
          ? 'السنة الأولى (أولى ابتدائي)'
          : 'السنة الثانية (ثانية ابتدائي)',
      gender: studentPayload.gender === 'girl' ? 'girl' : 'boy',
      className:
        (typeof studentPayload.className === 'string' && studentPayload.className.trim()) ||
        existingStudent.className,
      birthDate: nextBirthDate,
      age: Math.min(20, Math.max(3, nextAge)),
      parentPhone:
        (typeof studentPayload.parentPhone === 'string' && studentPayload.parentPhone.trim()) ||
        existingStudent.parentPhone,
      motherPhone:
        typeof studentPayload.motherPhone === 'string'
          ? studentPayload.motherPhone.trim()
          : existingStudent.motherPhone,
      address:
        typeof studentPayload.address === 'string'
          ? studentPayload.address.trim()
          : existingStudent.address,
      deaconOrChoir:
        studentPayload.deaconOrChoir === 'شماس' ||
        studentPayload.deaconOrChoir === 'كورال' ||
        studentPayload.deaconOrChoir === 'شماس وكورال' ||
        studentPayload.deaconOrChoir === 'لا يوجد'
          ? studentPayload.deaconOrChoir
          : existingStudent.deaconOrChoir,
      avatarUrl:
        typeof studentPayload.avatarUrl === 'string'
          ? studentPayload.avatarUrl.trim()
          : existingStudent.avatarUrl,
      baptismDate:
        typeof studentPayload.baptismDate === 'string'
          ? studentPayload.baptismDate.trim()
          : existingStudent.baptismDate,
      servantInCharge:
        typeof studentPayload.servantInCharge === 'string'
          ? studentPayload.servantInCharge.trim()
          : existingStudent.servantInCharge,
      healthNotes:
        typeof studentPayload.healthNotes === 'string'
          ? studentPayload.healthNotes
          : existingStudent.healthNotes,
      spiritualNotes:
        typeof studentPayload.spiritualNotes === 'string'
          ? studentPayload.spiritualNotes
          : existingStudent.spiritualNotes,
      totalPoints: Math.min(
        1000000,
        Math.max(0, Math.round(Number(studentPayload.totalPoints ?? existingStudent.totalPoints) || 0))
      ),
      grades: {
        memoryVerse: clampScore(studentPayload.grades?.memoryVerse, existingStudent.grades.memoryVerse),
        bibleQuiz: clampScore(studentPayload.grades?.bibleQuiz, existingStudent.grades.bibleQuiz),
        behavior: clampScore(studentPayload.grades?.behavior, existingStudent.grades.behavior),
        activities: clampScore(studentPayload.grades?.activities, existingStudent.grades.activities),
        attendanceRate: clampScore(
          studentPayload.grades?.attendanceRate,
          existingStudent.grades.attendanceRate
        ),
      },
      pointsHistory: Array.isArray(studentPayload.pointsHistory)
        ? studentPayload.pointsHistory
        : existingStudent.pointsHistory,
      recentAttendance: Array.isArray(studentPayload.recentAttendance)
        ? studentPayload.recentAttendance
        : existingStudent.recentAttendance,
    };

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === studentId ? mergedStudent : s)),
      accounts: prev.accounts.map((a) =>
        a.id === studentId
          ? {
              ...a,
              name: mergedStudent.name,
              registeredPhone: mergedStudent.parentPhone || a.registeredPhone,
              ...(nextUsername ? { username: nextUsername } : {}),
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    }));

    res.json({ success: true, state: projected });
  });

  app.delete('/api/students/:id', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const studentId = req.params.id;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
      accounts: prev.accounts.filter((a) => a.id !== studentId),
    }));
    res.json({ success: true, state: projected });
  });

  app.post('/api/students/:id/points', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const studentId = req.params.id;
    const points = Number(req.body?.points) || 0;
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim()
      : 'مشاركة متميزة';

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const entry = {
          id: `p-${Date.now()}`,
          date: getTodayLocalIsoDate(),
          title: reason,
          points,
          type: points >= 0 ? ('bonus' as const) : ('penalty' as const),
        };
        return {
          ...s,
          totalPoints: Math.max(0, s.totalPoints + points),
          pointsHistory: [entry, ...s.pointsHistory],
        };
      }),
    }));

    res.json({ success: true, state: projected });
  });

  app.post('/api/students/reset-points', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const confirmationWord =
      typeof req.body?.confirmationWord === 'string' ? req.body.confirmationWord.trim() : '';

    if (
      confirmationWord !== 'تصفير النقاط' &&
      confirmationWord !== 'تأكيد' &&
      confirmationWord !== 'تصفير'
    ) {
      res.status(400).json({
        success: false,
        error: 'الكلمة التأكيدية غير صحيحة. يرجى كتابة "تصفير النقاط" للمتابعة',
      });
      return;
    }

    const todayStr = getTodayLocalIsoDate();
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => ({
        ...s,
        totalPoints: 0,
        pointsHistory: [
          {
            id: `rst-${Date.now()}-${s.id}`,
            date: todayStr,
            title: 'تصفير رسمي لكافة النقاط',
            points: 0,
            type: 'penalty' as const,
            reason: `تم تصفير النقاط رسمياً بواسطة ${actor.name} (إعادة ضبط سنوية/فصلية)`,
          },
          ...s.pointsHistory,
        ],
      })),
    }));

    res.json({ success: true, state: projected });
  });

  app.post('/api/attendance', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const date = typeof req.body?.date === 'string' && req.body.date ? req.body.date : getTodayLocalIsoDate();
    const recordMap = (req.body?.recordMap || {}) as Record<string, 'present' | 'absent' | 'excused'>;

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        const status = recordMap[s.id];
        if (!status) return s;
        const filtered = s.recentAttendance.filter((a) => a.date !== date);
        const updatedAttendance = [{ date, status }, ...filtered];
        const presents = updatedAttendance.filter((a) => a.status === 'present').length;
        const rate = updatedAttendance.length > 0 ? Math.round((presents / updatedAttendance.length) * 100) : 0;
        return {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
      }),
    }));

    res.json({ success: true, state: projected });
  });

  app.post('/api/students/:studentId/attendance', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const { studentId } = req.params;
    const { date, status } = req.body || {};
    if (!date || !['present', 'absent', 'excused'].includes(status)) {
      res.status(400).json({ error: 'بيانات الحضور غير صالحة' });
      return;
    }

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const filtered = s.recentAttendance.filter((a) => a.date !== date);
        const updatedAttendance = [{ date, status }, ...filtered];
        const presents = updatedAttendance.filter((a) => a.status === 'present').length;
        const rate = updatedAttendance.length > 0 ? Math.round((presents / updatedAttendance.length) * 100) : 0;
        return {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
      }),
    }));

    res.json({ success: true, state: projected });
  });

  app.delete('/api/students/:studentId/attendance', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const { studentId } = req.params;
    const { date } = req.body || {};
    if (!date) {
      res.status(400).json({ error: 'تاريخ الحضور مطلوب' });
      return;
    }

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const updatedAttendance = s.recentAttendance.filter((a) => a.date !== date);
        const presents = updatedAttendance.filter((a) => a.status === 'present').length;
        const rate = updatedAttendance.length > 0 ? Math.round((presents / updatedAttendance.length) * 100) : 0;
        return {
          ...s,
          grades: { ...s.grades, attendanceRate: rate },
          recentAttendance: updatedAttendance,
        };
      }),
    }));

    res.json({ success: true, state: projected });
  });

  // ==================== SERVANTS ROUTES ====================
  app.post('/api/servants', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (!name || !phone) {
      res.status(400).json({ error: 'يرجى إدخال اسم الخادم ورقم الهاتف' });
      return;
    }

    const st = dbStore.getState();
    const newId =
      typeof body.id === 'string' && body.id.trim() && !st.servants.some((s) => s.id === body.id)
        ? body.id.trim()
        : `srv-${Date.now()}`;
    const role: UserRole =
      body.role === 'head_servant' || body.role === 'assistant_head' || body.role === 'servant'
        ? body.role
        : 'servant';

    const newServant: ServantRecord = {
      id: newId,
      name,
      role,
      title:
        (typeof body.title === 'string' && body.title.trim()) ||
        (role === 'head_servant'
          ? 'أمين الفصل'
          : role === 'assistant_head'
          ? 'مساعد أمين الفصل'
          : 'خادم بالأسرة'),
      assignedGrade:
        body.assignedGrade === 'first_primary' || body.assignedGrade === 'second_primary'
          ? body.assignedGrade
          : 'both',
      phone,
      email: typeof body.email === 'string' ? body.email.trim() : '',
      avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '',
      jobOrCollege: typeof body.jobOrCollege === 'string' ? body.jobOrCollege.trim() : '',
      confessionFather:
        typeof body.confessionFather === 'string' ? body.confessionFather.trim() : '',
      address: typeof body.address === 'string' ? body.address.trim() : '',
    };

    const baseUsername =
      (typeof body.username === 'string' && body.username.trim().toLowerCase()) ||
      `srv.${phone.slice(-4) || Math.floor(1000 + Math.random() * 9000)}`;
    const cleanUsername = st.accounts.some((a) => a.username.toLowerCase() === baseUsername)
      ? `${baseUsername}.${String(Date.now()).slice(-4)}`
      : baseUsername;
    const tempPass =
      (typeof body.temporaryPassword === 'string' && body.temporaryPassword.trim()) ||
      'Servant@2026';

    const now = new Date().toISOString();
    const newAccount: AccountRecord = {
      id: newId,
      userType: 'servant',
      name,
      role,
      username: cleanUsername,
      password: '••••••••',
      passwordHash: hashPasswordNode(tempPass),
      isTemporaryPassword: true,
      temporaryPasswordString: tempPass,
      mustChangePassword: true,
      registeredPhone: phone,
      createdAt: now,
      updatedAt: now,
    };

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servants: prev.servants.some((s) => s.id === newId)
        ? prev.servants
        : [...prev.servants, newServant],
      accounts: prev.accounts.some((a) => a.id === newId)
        ? prev.accounts
        : [newAccount, ...prev.accounts],
    }));

    const createdAccount = projected.accounts.find((a) => a.id === newId);
    res.status(201).json({
      success: true,
      servant: newServant,
      account: createdAccount ? { ...createdAccount, passwordHash: newAccount.passwordHash } : undefined,
      state: projected,
    });
  });

  app.put('/api/servants/:id', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const servantId = req.params.id;
    const body = req.body as Partial<ServantRecord> & { username?: string };
    const { username: rawUsername, ...servantPayload } = body || {};

    if (!servantPayload || typeof servantPayload.name !== 'string' || !servantPayload.name.trim()) {
      res.status(400).json({ error: 'بيانات الخادم غير مكتملة (الاسم مطلوب)' });
      return;
    }

    const st = dbStore.getState();
    const existingServant = st.servants.find((s) => s.id === servantId);
    if (!existingServant) {
      res.status(404).json({ error: 'الخادم غير موجود بالسجلات' });
      return;
    }

    const nextRole: UserRole =
      servantPayload.role === 'head_servant' ||
      servantPayload.role === 'assistant_head' ||
      servantPayload.role === 'servant'
        ? servantPayload.role
        : existingServant.role;

    if (actor.role !== 'head_servant') {
      if (existingServant.role === 'head_servant') {
        res.status(403).json({
          error: 'غير مصرح: تعديل بيانات أو حساب أمين الفصل متاح لأمين الفصل فقط',
        });
        return;
      }
      if (nextRole === 'head_servant') {
        res.status(403).json({
          error: 'غير مصرح: ترقية حساب لرتبة أمين الفصل متاحة لأمين الفصل فقط',
        });
        return;
      }
    }

    if (existingServant.role === 'head_servant' && nextRole !== 'head_servant') {
      const otherHeads = st.servants.filter((s) => s.id !== servantId && s.role === 'head_servant');
      if (otherHeads.length === 0) {
        res.status(400).json({
          error: 'لا يمكن تغيير رتبة أمين الفصل الوحيد قبل تعيين أمين فصل آخر بديلاً له',
        });
        return;
      }
    }

    let nextUsername: string | undefined;
    if (typeof rawUsername === 'string') {
      const cleanUser = rawUsername.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        res.status(400).json({
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        });
        return;
      }
      const conflict = st.accounts.some((a) => a.id !== servantId && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        res.status(409).json({ error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' });
        return;
      }
      nextUsername = cleanUser;
    }

    const mergedServant: ServantRecord = {
      ...existingServant,
      ...servantPayload,
      id: servantId,
      name: servantPayload.name.trim(),
      role: nextRole,
      title:
        (typeof servantPayload.title === 'string' && servantPayload.title.trim()) ||
        existingServant.title,
      assignedGrade:
        servantPayload.assignedGrade === 'first_primary' ||
        servantPayload.assignedGrade === 'second_primary' ||
        servantPayload.assignedGrade === 'both'
          ? servantPayload.assignedGrade
          : existingServant.assignedGrade,
      phone:
        (typeof servantPayload.phone === 'string' && servantPayload.phone.trim()) ||
        existingServant.phone,
      email: typeof servantPayload.email === 'string' ? servantPayload.email.trim() : existingServant.email || '',
      avatarUrl:
        typeof servantPayload.avatarUrl === 'string'
          ? servantPayload.avatarUrl.trim()
          : existingServant.avatarUrl,
      jobOrCollege:
        typeof servantPayload.jobOrCollege === 'string'
          ? servantPayload.jobOrCollege.trim()
          : existingServant.jobOrCollege,
      confessionFather:
        typeof servantPayload.confessionFather === 'string'
          ? servantPayload.confessionFather.trim()
          : existingServant.confessionFather,
      address:
        typeof servantPayload.address === 'string'
          ? servantPayload.address.trim()
          : existingServant.address,
    };

    const nameChanged = existingServant.name !== mergedServant.name;

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servants: prev.servants.map((s) => (s.id === servantId ? mergedServant : s)),
      students: nameChanged
        ? prev.students.map((std) =>
            std.servantInCharge === existingServant.name
              ? { ...std, servantInCharge: mergedServant.name }
              : std
          )
        : prev.students,
      accounts: prev.accounts.map((a) =>
        a.id === servantId
          ? {
              ...a,
              name: mergedServant.name,
              role: mergedServant.role,
              registeredPhone: mergedServant.phone || a.registeredPhone,
              ...(nextUsername ? { username: nextUsername } : {}),
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    }));

    res.json({ success: true, state: projected });
  });

  app.patch('/api/servants/me', requireAuth, requireServant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const updatedData = (req.body || {}) as Partial<ServantRecord> & { username?: string };
    const isHead = actor.role === 'head_servant';

    let nextUsername: string | undefined;
    if (typeof updatedData.username === 'string') {
      if (!isHead) {
        res.status(403).json({
          error: 'غير مصرح: تعديل اسم المستخدم من البيانات الشخصية متاح لأمين الفصل فقط',
        });
        return;
      }
      const cleanUser = updatedData.username.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 2 || cleanUser.length > 80 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        res.status(400).json({
          error: 'اسم المستخدم يجب أن يكون بين 2 و80 حرفاً ويحتوي على أحرف إنجليزية وأرقام أو (. _ -) فقط',
        });
        return;
      }
      const conflict = dbStore
        .getState()
        .accounts.some((a) => a.id !== actor.id && a.username.toLowerCase() === cleanUser);
      if (conflict) {
        res.status(409).json({ error: 'اسم المستخدم هذا مستخدم بالفعل من قِبل حساب آخر' });
        return;
      }
      nextUsername = cleanUser;
    }

    const projected = commitAndBroadcast(actor, (prev) => {
      const currentServant = prev.servants.find((s) => s.id === actor.id);
      if (!currentServant) return prev;

      const updated: ServantRecord = {
        ...currentServant,
        ...(isHead && typeof updatedData.name === 'string' && updatedData.name.trim()
          ? { name: updatedData.name.trim() }
          : {}),
        ...(isHead && typeof updatedData.title === 'string' && updatedData.title.trim()
          ? { title: updatedData.title.trim() }
          : {}),
        ...(isHead &&
        (updatedData.assignedGrade === 'first_primary' ||
          updatedData.assignedGrade === 'second_primary' ||
          updatedData.assignedGrade === 'both')
          ? { assignedGrade: updatedData.assignedGrade }
          : {}),
        ...(isHead && typeof updatedData.email === 'string' ? { email: updatedData.email.trim() } : {}),
        ...(typeof updatedData.avatarUrl === 'string'
          ? { avatarUrl: updatedData.avatarUrl.trim() }
          : {}),
        ...(typeof updatedData.phone === 'string' ? { phone: updatedData.phone.trim() } : {}),
        ...(typeof updatedData.address === 'string' ? { address: updatedData.address.trim() } : {}),
        ...(typeof updatedData.jobOrCollege === 'string'
          ? { jobOrCollege: updatedData.jobOrCollege.trim() }
          : {}),
        ...(typeof updatedData.confessionFather === 'string'
          ? { confessionFather: updatedData.confessionFather.trim() }
          : {}),
      };

      const changes: Array<{ field: string; oldVal: string; newVal: string }> = [];
      if (updated.name !== currentServant.name) {
        changes.push({ field: 'الاسم الكامل', oldVal: currentServant.name, newVal: updated.name });
      }
      if (updated.title !== currentServant.title) {
        changes.push({ field: 'المسمى الخدمي', oldVal: currentServant.title, newVal: updated.title });
      }
      if (updated.phone !== currentServant.phone) {
        changes.push({
          field: 'رقم الهاتف الشخصي',
          oldVal: currentServant.phone,
          newVal: updated.phone,
        });
      }
      if (updated.address !== currentServant.address) {
        changes.push({
          field: 'العنوان السكني',
          oldVal: currentServant.address,
          newVal: updated.address,
        });
      }
      if (updated.jobOrCollege !== currentServant.jobOrCollege) {
        changes.push({
          field: 'المهنة / الكلية',
          oldVal: currentServant.jobOrCollege,
          newVal: updated.jobOrCollege,
        });
      }
      if (updated.confessionFather !== currentServant.confessionFather) {
        changes.push({
          field: 'أب الاعتراف',
          oldVal: currentServant.confessionFather,
          newVal: updated.confessionFather,
        });
      }
      if (nextUsername && nextUsername !== actor.username) {
        changes.push({
          field: 'اسم المستخدم للدخول',
          oldVal: actor.username,
          newVal: nextUsername,
        });
      }

      const timeStr = formatDateTimeLabel();
      const newLogs = changes.map((ch) => ({
        id: `slog-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        servantId: currentServant.id,
        servantName: updated.name,
        changedField: ch.field,
        oldValue: ch.oldVal,
        newValue: ch.newVal,
        timestamp: timeStr,
        isReadByHead: false,
      }));

      const nameChanged = updated.name !== currentServant.name;

      return {
        ...prev,
        servants: prev.servants.map((s) => (s.id === currentServant.id ? updated : s)),
        students: nameChanged
          ? prev.students.map((std) =>
              std.servantInCharge === currentServant.name
                ? { ...std, servantInCharge: updated.name }
                : std
            )
          : prev.students,
        accounts: prev.accounts.map((a) =>
          a.id === currentServant.id
            ? {
                ...a,
                name: updated.name,
                registeredPhone: updated.phone,
                ...(nextUsername ? { username: nextUsername } : {}),
                updatedAt: new Date().toISOString(),
              }
            : a
        ),
        servantLogs: [...newLogs, ...prev.servantLogs],
      };
    });

    res.json({ success: true, state: projected });
  });

  app.delete('/api/servants/:id', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const servantId = req.params.id;
    if (actor.id === servantId) {
      res.status(400).json({
        success: false,
        error: 'لا يمكن حذف حساب الخادم الذي تستخدمه حالياً في الجلسة النشطة',
      });
      return;
    }

    const st = dbStore.getState();
    const target = st.servants.find((s) => s.id === servantId);
    if (!target) {
      res.status(404).json({ success: false, error: 'الخادم غير موجود بالسجلات' });
      return;
    }
    if (target.role === 'head_servant') {
      const remainingHeads = st.servants.filter((s) => s.role === 'head_servant');
      if (remainingHeads.length <= 1) {
        res.status(400).json({ success: false, error: 'لا يمكن حذف أمين الفصل الأساسي الوحيد' });
        return;
      }
    }

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servants: prev.servants.filter((s) => s.id !== servantId),
      accounts: prev.accounts.filter((a) => a.id !== servantId),
    }));

    res.json({ success: true, state: projected });
  });

  // ==================== ANNOUNCEMENTS ====================
  app.post('/api/announcements', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (!title || !content) {
      res.status(400).json({ error: 'يرجى إدخال عنوان ومحتوى الإعلان' });
      return;
    }

    const st = dbStore.getState();
    const servant = st.servants.find((s) => s.id === actor.id);
    const newAnn = {
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `ann-${Date.now()}`,
      title,
      content,
      date: getTodayLocalIsoDate(),
      authorName: servant?.name || actor.name,
      authorRole: servant?.title || 'أمانة الخدمة',
      targetAudience:
        body.targetAudience === 'students_only' || body.targetAudience === 'servants_only'
          ? (body.targetAudience as 'students_only' | 'servants_only')
          : ('all' as const),
      isImportant: Boolean(body.isImportant),
      tag: typeof body.tag === 'string' && body.tag.trim() ? body.tag.trim() : 'إعلان عام',
    };

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      announcements: prev.announcements.some((a) => a.id === newAnn.id)
        ? prev.announcements
        : [newAnn, ...prev.announcements],
    }));

    res.status(201).json({ success: true, state: projected });
  });

  app.delete('/api/announcements/:id', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const annId = req.params.id;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== annId),
    }));
    res.json({ success: true, state: projected });
  });

  // ==================== CHANGE REQUESTS & LOGS ====================
  app.post('/api/change-requests', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    if (actor.userType !== 'student' && actor.role !== 'student') {
      res.status(403).json({ error: 'طلبات تعديل البيانات مخصصة للمخدومين' });
      return;
    }

    const body = req.body || {};
    const newReq = {
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `req-${Date.now()}`,
      studentId: actor.id,
      studentName: actor.name,
      fieldToChange: String(body.fieldToChange || ''),
      oldValue: String(body.oldValue || ''),
      requestedValue: String(body.requestedValue || ''),
      description: String(body.description || ''),
      requestedAt: formatDateTimeLabel(),
      status: 'pending' as const,
    };

    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      changeRequests: prev.changeRequests.some((r) => r.id === newReq.id)
        ? prev.changeRequests
        : [newReq, ...prev.changeRequests],
    }));

    res.status(201).json({ success: true, state: projected });
  });

  app.post(
    '/api/change-requests/:id/review',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const requestId = req.params.id;
      const status = req.body?.status === 'approved' ? ('approved' as const) : ('rejected' as const);
      const reviewNotes = typeof req.body?.reviewNotes === 'string' ? req.body.reviewNotes : undefined;
      const timeStr = formatDateTimeLabel();

      const projected = commitAndBroadcast(actor, (prev) => {
        let approvedReq: (typeof prev.changeRequests)[number] | undefined;
        const nextRequests = prev.changeRequests.map((r) => {
          if (r.id !== requestId) return r;
          const updated = {
            ...r,
            status,
            reviewedBy: actor.name,
            reviewedAt: timeStr,
            reviewNotes:
              reviewNotes || (status === 'approved' ? 'تمت الموافقة وتحديث البيانات' : 'تم الرفض'),
          };
          if (status === 'approved') approvedReq = updated;
          return updated;
        });

        let nextStudents = prev.students;
        let nextAccounts = prev.accounts;

        if (approvedReq) {
          const reqItem = approvedReq;
          let nextAccName: string | undefined;
          let nextAccPhone: string | undefined;

          nextStudents = prev.students.map((std) => {
            if (std.id !== reqItem.studentId) return std;
            const u = { ...std };
            if (reqItem.fieldToChange.includes('الأب') || reqItem.fieldToChange.includes('parentPhone')) {
              u.parentPhone = reqItem.requestedValue;
              nextAccPhone = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('الأم') || reqItem.fieldToChange.includes('motherPhone')) {
              u.motherPhone = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('العنوان') || reqItem.fieldToChange.includes('address')) {
              u.address = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('الاسم') || reqItem.fieldToChange.includes('name')) {
              u.name = reqItem.requestedValue;
              nextAccName = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('الميلاد') || reqItem.fieldToChange.includes('birthDate')) {
              u.birthDate = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('صحي') || reqItem.fieldToChange.includes('healthNotes')) {
              u.healthNotes = reqItem.requestedValue;
            } else if (reqItem.fieldToChange.includes('السنة') || reqItem.fieldToChange.includes('الدراسية')) {
              if (reqItem.requestedValue.includes('ثان') || reqItem.requestedValue.includes('2')) {
                u.grade = 'second_primary';
                u.academicYear = 'السنة الثانية (ثانية ابتدائي)';
              } else {
                u.grade = 'first_primary';
                u.academicYear = 'السنة الأولى (أولى ابتدائي)';
              }
            } else if (
              reqItem.fieldToChange.includes('النوع') ||
              reqItem.fieldToChange.includes('ولد') ||
              reqItem.fieldToChange.includes('بنت')
            ) {
              u.gender = reqItem.requestedValue.includes('بنت') ? 'girl' : 'boy';
            }
            return u;
          });

          if (nextAccName || nextAccPhone) {
            nextAccounts = prev.accounts.map((a) =>
              a.id === reqItem.studentId
                ? {
                    ...a,
                    ...(nextAccName ? { name: nextAccName } : {}),
                    ...(nextAccPhone ? { registeredPhone: nextAccPhone } : {}),
                    updatedAt: new Date().toISOString(),
                  }
                : a
            );
          }
        }

        return {
          ...prev,
          changeRequests: nextRequests,
          students: nextStudents,
          accounts: nextAccounts,
        };
      });

      res.json({ success: true, state: projected });
    }
  );

  app.post('/api/servant-logs/:id/read', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const logId = req.params.id;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servantLogs: prev.servantLogs.map((l) => (l.id === logId ? { ...l, isReadByHead: true } : l)),
    }));
    res.json({ success: true, state: projected });
  });

  app.delete('/api/servant-logs/:id', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const logId = req.params.id;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servantLogs: prev.servantLogs.filter((l) => l.id !== logId),
    }));
    res.json({ success: true, state: projected });
  });

  app.delete('/api/servant-logs', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      servantLogs: [],
    }));
    res.json({ success: true, state: projected });
  });

  app.delete('/api/change-requests/reviewed', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      changeRequests: prev.changeRequests.filter((r) => r.status === 'pending'),
    }));
    res.json({ success: true, state: projected });
  });

  app.delete('/api/change-requests/:id', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const reqId = req.params.id;
    const projected = commitAndBroadcast(actor, (prev) => ({
      ...prev,
      changeRequests: prev.changeRequests.filter((r) => r.id !== reqId),
    }));
    res.json({ success: true, state: projected });
  });

  // ==================== MONTHLY SCHEDULES ====================
  app.post('/api/schedules/:scheduleId/weeks', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const { scheduleId } = req.params;
    const week = req.body || {};
    const resolvedIso =
      week.isoDate || parseArabicDateToIso(week.date) || getTodayLocalIsoDate();

    const projected = commitAndBroadcast(actor, (prev) => {
      const targetId = scheduleId || 'sch-current';
      const exists = prev.schedules.some((sch) => sch.id === targetId);
      const existingTarget = prev.schedules.find((sch) => sch.id === targetId);
      const nextNum =
        existingTarget && existingTarget.weeks.length > 0
          ? Math.max(...existingTarget.weeks.map((w) => w.weekNumber)) + 1
          : 1;
      const newItem = {
        ...week,
        id: typeof week.id === 'string' && week.id.trim() ? week.id.trim() : `w-${Date.now()}`,
        isoDate: resolvedIso,
        date: week.date || formatArabicDateLabel(resolvedIso),
        weekNumber: week.weekNumber || nextNum,
      };

      if (!exists) {
        return {
          ...prev,
          schedules: [
            ...prev.schedules,
            {
              id: targetId,
              monthName: formatArabicMonthLabel(resolvedIso),
              targetGrade: 'both' as const,
              weeks: [newItem],
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: actor.name,
            },
          ],
        };
      }

      return {
        ...prev,
        schedules: prev.schedules.map((sch) => {
          if (sch.id !== targetId) return sch;
          return {
            ...sch,
            monthName: sch.weeks.length === 0 ? formatArabicMonthLabel(resolvedIso) : sch.monthName,
            updatedAt: getTodayLocalIsoDate(),
            updatedBy: actor.name,
            weeks: [...sch.weeks, newItem],
          };
        }),
      };
    });

    res.status(201).json({ success: true, state: projected });
  });

  app.patch(
    '/api/schedules/:scheduleId/weeks/:weekId',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const { scheduleId, weekId } = req.params;
      const updatedWeek = req.body || {};
      const projected = commitAndBroadcast(actor, (prev) => ({
        ...prev,
        schedules: prev.schedules.map((sch) => {
          if (sch.id !== scheduleId) return sch;
          return {
            ...sch,
            updatedAt: getTodayLocalIsoDate(),
            updatedBy: actor.name,
            weeks: sch.weeks.map((w) => (w.id === weekId ? { ...w, ...updatedWeek } : w)),
          };
        }),
      }));
      res.json({ success: true, state: projected });
    }
  );

  app.delete(
    '/api/schedules/:scheduleId/weeks/:weekId',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const { scheduleId, weekId } = req.params;
      const projected = commitAndBroadcast(actor, (prev) => ({
        ...prev,
        schedules: prev.schedules.map((sch) =>
          sch.id === scheduleId
            ? {
                ...sch,
                updatedAt: getTodayLocalIsoDate(),
                updatedBy: actor.name,
                weeks: sch.weeks.filter((w) => w.id !== weekId),
              }
            : sch
        ),
      }));
      res.json({ success: true, state: projected });
    }
  );

  // ==================== VISITATION SCHEDULES (FIXED / PERMANENT) ====================
  const ensureFixedVisitationTarget = (
    prev: ChurchDbState,
    scheduleId: string,
    weekId: string,
    actorName: string
  ): MonthlyVisitationScheduleRecord[] => {
    const targetScheduleId = scheduleId || 'vis-permanent';
    const targetWeekId = weekId || 'vw-permanent';
    const existingSchedule = prev.visitationSchedules.find((sch) => sch.id === targetScheduleId);
    if (existingSchedule && existingSchedule.weeks.some((w) => w.id === targetWeekId)) {
      return prev.visitationSchedules;
    }

    const defaultWeek: WeeklyVisitationRecord = {
      id: targetWeekId,
      weekNumber: 1,
      date: 'جدول الافتقاد الثابت',
      notes: 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
      assignments: prev.servants.map((s) => ({
        servantId: s.id,
        servantName: s.name,
        studentIds: [] as string[],
      })),
      records: {},
    };

    if (!existingSchedule) {
      return [
        ...prev.visitationSchedules,
        {
          id: targetScheduleId,
          monthName: 'جدول الافتقاد الثابت',
          weeks: [defaultWeek],
          updatedAt: getTodayLocalIsoDate(),
          updatedBy: actorName,
        },
      ];
    }

    return prev.visitationSchedules.map((sch) =>
      sch.id === targetScheduleId
        ? {
            ...sch,
            monthName: sch.monthName || 'جدول الافتقاد الثابت',
            updatedAt: getTodayLocalIsoDate(),
            updatedBy: actorName,
            weeks: [...sch.weeks, defaultWeek],
          }
        : sch
    );
  };

  app.post('/api/visitation/:scheduleId/weeks', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const { scheduleId } = req.params;
    const isoDateOrLabel = String(req.body?.isoDateOrLabel || '');
    const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;

    const isIso = /^\d{4}-\d{2}-\d{2}$/.test(isoDateOrLabel.trim());
    const resolvedIso = isIso
      ? isoDateOrLabel.trim()
      : parseArabicDateToIso(isoDateOrLabel) || getTodayLocalIsoDate();
    const resolvedDateLabel = isIso ? formatArabicDateLabel(resolvedIso) : isoDateOrLabel.trim() || 'جدول الافتقاد الثابت';

    const projected = commitAndBroadcast(actor, (prev) => {
      const targetId = scheduleId || 'vis-permanent';
      const exists = prev.visitationSchedules.some((sch) => sch.id === targetId);
      const existingTarget = prev.visitationSchedules.find((sch) => sch.id === targetId);
      const weekNum =
        existingTarget && existingTarget.weeks.length > 0
          ? Math.max(...existingTarget.weeks.map((w) => w.weekNumber)) + 1
          : 1;
      const newWeek = {
        id: typeof req.body?.id === 'string' && req.body.id ? req.body.id : `vw-${Date.now()}`,
        weekNumber: weekNum,
        isoDate: resolvedIso,
        date: resolvedDateLabel,
        notes: notes || 'توزيع ثابت ومستمر لمتابعة وافتقاد مخدومي أسرة الملاك ميخائيل',
        assignments: prev.servants.map((s) => ({
          servantId: s.id,
          servantName: s.name,
          studentIds: [] as string[],
        })),
        records: {},
      };

      if (!exists) {
        return {
          ...prev,
          visitationSchedules: [
            ...prev.visitationSchedules,
            {
              id: targetId,
              monthName: 'جدول الافتقاد الثابت',
              weeks: [newWeek],
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: actor.name,
            },
          ],
        };
      }

      return {
        ...prev,
        visitationSchedules: prev.visitationSchedules.map((sch) => {
          if (sch.id !== targetId) return sch;
          return {
            ...sch,
            updatedAt: getTodayLocalIsoDate(),
            updatedBy: actor.name,
            weeks: [...sch.weeks, newWeek],
          };
        }),
      };
    });

    res.status(201).json({ success: true, state: projected });
  });

  app.put(
    '/api/visitation/:scheduleId/weeks/:weekId/record',
    requireAuth,
    requireServant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const scheduleId = req.params.scheduleId || 'vis-permanent';
      const weekId = req.params.weekId || 'vw-permanent';
      const studentId = String(req.body?.studentId || '');
      const status = (req.body?.status || 'pending') as VisitationStatus;
      const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;

      const projected = commitAndBroadcast(actor, (prev) => {
        const schedulesBase = ensureFixedVisitationTarget(prev, scheduleId, weekId, actor.name);
        return {
          ...prev,
          visitationSchedules: schedulesBase.map((sch) => {
            if (sch.id !== scheduleId) return sch;
            return {
              ...sch,
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: actor.name,
              weeks: sch.weeks.map((w) => {
                if (w.id !== weekId) return w;
                const existing = w.records[studentId] || {
                  studentId,
                  servantId: actor.id,
                  status: 'pending' as VisitationStatus,
                };
                return {
                  ...w,
                  records: {
                    ...w.records,
                    [studentId]: {
                      ...existing,
                      status,
                      notes: notes !== undefined ? notes : existing.notes,
                      updatedAt: new Date().toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    },
                  },
                };
              }),
            };
          }),
        };
      });

      res.json({ success: true, state: projected });
    }
  );

  app.put(
    '/api/visitation/:scheduleId/weeks/:weekId/assignments',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const scheduleId = req.params.scheduleId || 'vis-permanent';
      const weekId = req.params.weekId || 'vw-permanent';
      const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : [];

      const projected = commitAndBroadcast(actor, (prev) => {
        const schedulesBase = ensureFixedVisitationTarget(prev, scheduleId, weekId, actor.name);
        return {
          ...prev,
          visitationSchedules: schedulesBase.map((sch) =>
            sch.id === scheduleId
              ? {
                  ...sch,
                  updatedAt: getTodayLocalIsoDate(),
                  updatedBy: actor.name,
                  weeks: sch.weeks.map((w) => (w.id === weekId ? { ...w, assignments } : w)),
                }
              : sch
          ),
        };
      });

      res.json({ success: true, state: projected });
    }
  );

  app.post(
    '/api/visitation/:scheduleId/weeks/:weekId/auto-distribute',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const scheduleId = req.params.scheduleId || 'vis-permanent';
      const weekId = req.params.weekId || 'vw-permanent';

      const projected = commitAndBroadcast(actor, (prev) => {
        if (prev.servants.length === 0) return prev;
        const schedulesBase = ensureFixedVisitationTarget(prev, scheduleId, weekId, actor.name);
        const newAssignments = prev.servants.map((s) => ({
          servantId: s.id,
          servantName: s.name,
          studentIds: [] as string[],
        }));
        prev.students.forEach((student, idx) => {
          newAssignments[idx % prev.servants.length].studentIds.push(student.id);
        });

        return {
          ...prev,
          visitationSchedules: schedulesBase.map((sch) => {
            if (sch.id !== scheduleId) return sch;
            return {
              ...sch,
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: `${actor.name} (توزيع تلقائي)`,
              weeks: sch.weeks.map((w) => {
                if (w.id !== weekId) return w;
                const newRecords: WeeklyVisitationRecord['records'] = {};
                newAssignments.forEach((asg) => {
                  asg.studentIds.forEach((stId) => {
                    const prevRec = w.records[stId];
                    newRecords[stId] = prevRec
                      ? { ...prevRec, servantId: asg.servantId }
                      : {
                          studentId: stId,
                          servantId: asg.servantId,
                          status: 'pending',
                        };
                  });
                });
                return { ...w, assignments: newAssignments, records: newRecords };
              }),
            };
          }),
        };
      });

      res.json({ success: true, state: projected });
    }
  );

  app.post(
    '/api/visitation/:scheduleId/weeks/:weekId/reset-statuses',
    requireAuth,
    requireHeadOrAssistant,
    (req: AuthedRequest, res) => {
      const actor = req.authAccount!;
      const scheduleId = req.params.scheduleId || 'vis-permanent';
      const weekId = req.params.weekId || 'vw-permanent';

      const projected = commitAndBroadcast(actor, (prev) => {
        const schedulesBase = ensureFixedVisitationTarget(prev, scheduleId, weekId, actor.name);
        return {
          ...prev,
          visitationSchedules: schedulesBase.map((sch) => {
            if (sch.id !== scheduleId) return sch;
            return {
              ...sch,
              updatedAt: getTodayLocalIsoDate(),
              updatedBy: `${actor.name} (تصفير الحالات)`,
              weeks: sch.weeks.map((w) => {
                if (w.id !== weekId) return w;
                const resetRecords: WeeklyVisitationRecord['records'] = {};
                w.assignments.forEach((asg) => {
                  asg.studentIds.forEach((stId) => {
                    resetRecords[stId] = {
                      studentId: stId,
                      servantId: asg.servantId,
                      status: 'pending',
                    };
                  });
                });
                return { ...w, records: resetRecords };
              }),
            };
          }),
        };
      });

      res.json({ success: true, state: projected });
    }
  );

  // ==================== CLOUD HYDRATION & ADMIN RESET ====================
  app.post('/api/cloud/hydrate', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const body = req.body || {};
    const current = dbStore.getState();

    // Only block stale pre-wipe snapshots after an explicit admin reset in this runtime
    if (current.cleanResetAt && current.revision > 1 && lastExplicitResetAtMs > 0) {
      const resetMs = Math.max(Date.parse(current.cleanResetAt) || 0, lastExplicitResetAtMs);
      const cloudMs = typeof body.cloudMaxUpdatedMs === 'number' ? body.cloudMaxUpdatedMs : 0;
      if (cloudMs <= resetMs) {
        res.json({ success: true, state: dbStore.getProjectedStateForAccount(actor), skippedStale: true });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const buildMerged = (prev: ChurchDbState): ChurchDbState => {
      const nextAccounts: AccountRecord[] =
        Array.isArray(body.accounts) && body.accounts.length > 0
          ? body.accounts.map((remoteAcc: AccountRecord) => {
              const existing = prev.accounts.find((a) => a.id === remoteAcc.id);
              const maskedCompatHash = hashPasswordSyncCompat('••••••••', remoteAcc.id);
              const hasRealRemoteHash =
                typeof remoteAcc.passwordHash === 'string' &&
                remoteAcc.passwordHash.startsWith('sha256:') &&
                remoteAcc.passwordHash.length >= 32 &&
                remoteAcc.passwordHash !== maskedCompatHash;
              const isTemp = Boolean(remoteAcc.isTemporaryPassword);
              return {
                ...remoteAcc,
                password: '••••••••',
                passwordHash: hasRealRemoteHash
                  ? remoteAcc.passwordHash
                  : existing?.passwordHash || hashPasswordNode('Mikhail@2026'),
                isTemporaryPassword: isTemp,
                mustChangePassword: Boolean(remoteAcc.mustChangePassword),
                temporaryPasswordString: isTemp
                  ? remoteAcc.temporaryPasswordString || existing?.temporaryPasswordString
                  : undefined,
                createdAt: normalizeIsoTimestamp(remoteAcc.createdAt, existing?.createdAt || nowIso),
                updatedAt: normalizeIsoTimestamp(remoteAcc.updatedAt, nowIso),
              };
            })
          : prev.accounts;

      return {
        ...prev,
        students: Array.isArray(body.students) && body.students.length > 0 ? body.students : prev.students,
        servants: Array.isArray(body.servants) && body.servants.length > 0 ? body.servants : prev.servants,
        accounts: nextAccounts,
        announcements:
          Array.isArray(body.announcements) && body.announcements.length > 0
            ? body.announcements
            : prev.announcements,
        changeRequests:
          Array.isArray(body.changeRequests) && body.changeRequests.length > 0
            ? body.changeRequests
            : prev.changeRequests,
        servantLogs:
          Array.isArray(body.servantLogs) && body.servantLogs.length > 0
            ? body.servantLogs
            : prev.servantLogs,
        schedules:
          Array.isArray(body.schedules) && body.schedules.length > 0 ? body.schedules : prev.schedules,
        visitationSchedules:
          Array.isArray(body.visitationSchedules) && body.visitationSchedules.length > 0
            ? body.visitationSchedules
            : prev.visitationSchedules,
      };
    };

    const candidate = buildMerged(current);
    const hasDiff =
      JSON.stringify({
        students: current.students,
        servants: current.servants,
        accounts: current.accounts,
        announcements: current.announcements,
        changeRequests: current.changeRequests,
        servantLogs: current.servantLogs,
        schedules: current.schedules,
        visitationSchedules: current.visitationSchedules,
      }) !==
      JSON.stringify({
        students: candidate.students,
        servants: candidate.servants,
        accounts: candidate.accounts,
        announcements: candidate.announcements,
        changeRequests: candidate.changeRequests,
        servantLogs: candidate.servantLogs,
        schedules: candidate.schedules,
        visitationSchedules: candidate.visitationSchedules,
      });

    if (!hasDiff) {
      res.json({ success: true, state: dbStore.getProjectedStateForAccount(actor) });
      return;
    }

    const projected = commitAndBroadcast(actor, buildMerged);
    res.json({ success: true, state: projected });
  });

  app.post('/api/admin/reset-default', requireAuth, requireHeadOrAssistant, (req: AuthedRequest, res) => {
    const actor = req.authAccount!;
    const seeded = loadInitialSeed();
    const nowIso = new Date().toISOString();
    lastExplicitResetAtMs = Date.now();

    const committed = dbStore.commit((prev) => {
      const liveHeads = prev.servants.filter((s) => s.role === 'head_servant');
      const keptServants = liveHeads.length > 0 ? liveHeads : seeded.servants;
      const keptHeadIds = new Set(keptServants.map((s) => s.id));

      const liveHeadAccounts = prev.accounts.filter(
        (a) => keptHeadIds.has(a.id) || a.role === 'head_servant'
      );
      const keptAccounts = liveHeadAccounts.length > 0 ? liveHeadAccounts : seeded.accounts;

      return {
        ...prev,
        cleanResetAt: nowIso,
        students: [],
        servants: keptServants,
        accounts: keptAccounts,
        announcements: [],
        changeRequests: [],
        servantLogs: [],
        schedules: [],
        visitationSchedules: [],
      };
    });

    broadcastStateUpdate(committed.revision, committed.updatedAt);
    const freshActor =
      committed.accounts.find((a) => a.id === actor.id) || committed.accounts[0];
    res.json({
      success: true,
      state: freshActor ? dbStore.getProjectedStateForAccount(freshActor) : null,
    });
  });

  // ==================== VITE / STATIC FRONTEND ====================
 return app;
}

if (!process.env.VERCEL) {
  (async () => {
    const app = createApp();
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.join(process.cwd(), 'dist');
      if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get('*', (_req, res) => {
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on http://0.0.0.0:${PORT}`);
    });
  })().catch((err) => {
    console.error('Failed to start Express server:', err);
    process.exit(1);
  });
}
