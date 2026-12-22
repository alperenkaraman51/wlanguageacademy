import { Hono } from 'hono';
import { academicRoutes } from './routes/academics';
import { adminApplicationRoutes, publicRegisterRoutes } from './routes/applications';
import { authRoutes } from './routes/auth';
import { contractRoutes } from './routes/contracts';
import { dashboardReportRoutes } from './routes/dashboard_reports';
import { financeRoutes } from './routes/finance';
import { importRoutes } from './routes/imports';
import { parentPortalRoutes } from './routes/parent_portal';
import { parentRoutes } from './routes/parents';
import { studentRoutes } from './routes/students';
import { AppContext } from './types';

const app = new Hono<AppContext>();

// Güvenlik Başlıkları (CSP, X-Frame-Options, nosniff)
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// API Rotaları (/portal/api/*)
const api = new Hono<AppContext>();
api.get('/health', (c) => c.json({ ok: true, service: 'wlanguageacademy-portal', env: c.env.APP_ENV }));
api.route('/auth', authRoutes);
api.route('/public', publicRegisterRoutes);
api.route('/students', studentRoutes);
api.route('/parents', parentRoutes);
api.route('/imports', importRoutes);
api.route('/applications', adminApplicationRoutes);
api.route('/finance', financeRoutes);
api.route('/academics', academicRoutes);
api.route('/contracts', contractRoutes);
api.route('/admin', dashboardReportRoutes);
api.route('/parent-portal', parentPortalRoutes);

api.notFound((c) => c.json({ ok: false, error: 'API uç noktası bulunamadı.' }, 404));
api.onError((err, c) => {
  // Hassas kişisel verileri asla loglara yazma
  return c.json({ ok: false, error: err?.message ? 'İşlem sırasında sunucu hatası oluştu.' : 'Sunucu hatası.' }, 500);
});

app.route('/portal/api', api);

// Kök "/" isteği yerel geliştirme modunda /portal'a yönlendirir
app.get('/', (c) => c.redirect('/portal', 302));

// Statik dosyalar ve React SPA Rotaları (/portal, /portal/login, /portal/register, /portal/admin, /portal/parent)
app.all('*', async (c) => {
  const url = new URL(c.req.url);
  if (!url.pathname.startsWith('/portal')) {
    return c.notFound();
  }

  // Statik varlık ise doğrudan ASSETS üzerinden dön (.js, .css, .ttf, .png, .svg vb.)
  if (/\.[a-zA-Z0-9]{2,6}$/.test(url.pathname) && !url.pathname.endsWith('.html')) {
    const assetRes = await c.env.ASSETS.fetch(c.req.raw);
    if (assetRes.status !== 404) return assetRes;
  }

  // SPA fallback -> /portal/index.html
  const indexUrl = new URL('/portal/index.html', url.origin);
  return await c.env.ASSETS.fetch(new Request(indexUrl.toString(), c.req.raw));
});

export default app;
