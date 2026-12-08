import { expect, test } from '@playwright/test';

test('redirects anonymous users to login', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/login/);

  await expect(page.getByRole('button', { name: 'Sign in securely' })).toBeVisible();
});

test('rejects cross-origin authentication requests', async ({ request }) => {
  const response = await request.post('/api/auth/login', {
    headers: {
      Origin: 'https://invalid.example',
      'Content-Type': 'application/json',
    },
    data: {
      email: 'admin@example.com',
      password: 'invalid',
    },
  });

  expect(response.status()).toBe(403);
});

test('supports secure login and logout', async ({ page, context }) => {
  const email = process.env.ADMIN_E2E_EMAIL;
  const password = process.env.ADMIN_E2E_PASSWORD;

  if (!email || !password) {
    throw new Error('Admin E2E credentials are required');
  }

  await page.goto('/login');

  await page.getByLabel('Email address').fill(email);

  await page.getByLabel('Password', { exact: true }).fill(password);

  await page
    .getByRole('button', {
      name: 'Sign in securely',
    })
    .click();

  await expect(
    page.getByRole('heading', {
      name: 'Academic overview',
    }),
  ).toBeVisible();

  const cookies = await context.cookies();

  const session = cookies.find((cookie) => cookie.name.endsWith('vv-admin-session'));

  expect(session).toBeDefined();
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe('Strict');
  expect(session?.value).toMatch(/^[a-f0-9]{64}$/);

  expect(cookies.some((cookie) => cookie.name.endsWith('vv-admin-access'))).toBe(false);

  await page.reload();

  await expect(
    page.getByRole('heading', {
      name: 'Academic overview',
    }),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Sign out',
    })
    .click();

  await expect(page).toHaveURL(/\/login/);

  await page.goto('/');

  await expect(page).toHaveURL(/\/login/);
});
