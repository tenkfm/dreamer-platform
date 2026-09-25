// Bundles AdminJS's frontend once, at image build time (Dockerfile). In
// production AdminJS would otherwise bundle at every start - slow, and it needs
// a writable tree; the runtime image sets ADMIN_JS_SKIP_BUNDLE=true instead.
process.env.NODE_ENV = 'production';
const { default: AdminJS } = await import('adminjs');
await new AdminJS({}).initialize();
