import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://localhost:5173';
const PASSWORD = 'Password123!';

const USERS = {
  admin: { email: 'admin@fems.local', dashboard: '/admin/dashboard', role: 'Admin' },
  staff: { email: 'staff@fems.local', dashboard: '/staff/dashboard', role: 'Staff' },
  technician: { email: 'tech@fems.local', dashboard: '/technician/dashboard', role: 'Technician' },
  customer: { email: 'customer@fems.local', dashboard: '/customer/dashboard', role: 'Customer' },
} as const;

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/dashboard|verify-otp/, { timeout: 15000 });
  if (page.url().includes('verify-otp')) {
    throw new Error(`OTP required for ${email} — disable LOGIN_REQUIRES_OTP for E2E`);
  }
}

async function logout(page: Page) {
  await page.getByRole('button', { name: /System Administrator|Staff Member|Technician|Customer/i }).click().catch(async () => {
    await page.locator('button').filter({ has: page.locator('[class*="avatar"]') }).first().click();
  });
  await page.getByRole('menuitem', { name: 'Log out' }).click({ timeout: 5000 }).catch(async () => {
    await page.locator('text=Log out').click();
  });
  await page.waitForURL(/login|^\/$/, { timeout: 10000 });
}

test.describe('FEMS Browser E2E', () => {
  test('Landing page loads', async ({ page }) => {
    await page.goto(BASE);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: /sign in|login|get started/i }).first()).toBeVisible();
  });

  test('Login page loads', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('Signup page loads', async ({ page }) => {
    await page.goto(`${BASE}/signup`);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test('Forgot password page loads', async ({ page }) => {
    await page.goto(`${BASE}/forgot-password`);
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test('Admin — login and all management pages', async ({ page }) => {
    await login(page, USERS.admin.email);
    await expect(page).toHaveURL(new RegExp(USERS.admin.dashboard));
    await expect(page.getByText('Admin Dashboard').first()).toBeVisible({ timeout: 15000 });

    const pages = [
      { nav: 'Customers', heading: /customer/i },
      { nav: 'Products', heading: /product|inventory/i },
      { nav: 'Orders', heading: /order/i },
      { nav: 'Invoices', heading: /invoice/i },
      { nav: 'Assets', heading: /asset|extinguisher/i },
      { nav: 'Service Requests', heading: /service/i },
      { nav: 'Notifications', heading: /notification/i },
      { nav: 'Reports', heading: /report/i },
      { nav: 'Escalations', heading: /escalation|compliance/i },
      { nav: 'Profile', heading: /profile/i },
    ];

    for (const p of pages) {
      await page.getByRole('link', { name: p.nav, exact: true }).click();
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
    }
  });

  test('Staff — login and dashboard', async ({ page }) => {
    await login(page, USERS.staff.email);
    await expect(page).toHaveURL(new RegExp(USERS.staff.dashboard));
    await expect(page.getByText(/staff dashboard/i).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole('link', { name: 'Customers', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  });

  test('Technician — login and service requests', async ({ page }) => {
    await login(page, USERS.technician.email);
    await expect(page).toHaveURL(new RegExp(USERS.technician.dashboard));
    await expect(page.getByText(/technician dashboard/i).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole('link', { name: 'Service Requests', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  });

  test('Customer — login, shop, cart, orders', async ({ page }) => {
    await login(page, USERS.customer.email);
    await expect(page).toHaveURL(new RegExp(USERS.customer.dashboard));
    await expect(page.getByText(/customer dashboard|dashboard/i).first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('link', { name: 'Browse Products', exact: true }).click();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });

    // Try add to cart if product cards exist
    const addBtn = page.getByRole('button', { name: /add to cart/i }).first();
    if (await addBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addBtn.click();
    }

    await page.getByRole('link', { name: 'My Orders', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('link', { name: 'My Invoices', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('link', { name: 'My Extinguishers', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('link', { name: 'Request Service', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  });

  test('Customer — browse product detail', async ({ page }) => {
    await login(page, USERS.customer.email);
    await page.getByRole('link', { name: 'Browse Products', exact: true }).click();
    await page.waitForLoadState('networkidle');

    const viewBtn = page.getByRole('link', { name: /view|details/i }).first();
    const productLink = page.locator('a[href*="/customer/shop/"]').first();
    if (await viewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await viewBtn.click();
    } else if (await productLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await productLink.click();
    } else {
      test.skip();
      return;
    }
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  });

  test('Admin — reports page has export controls', async ({ page }) => {
    await login(page, USERS.admin.email);
    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
    const exportBtn = page.getByRole('button', { name: /export|generate|pdf|csv|excel/i }).first();
    await expect(exportBtn).toBeVisible({ timeout: 10000 });
  });

  test('Invalid login shows error', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email').fill('wrong@fems.local');
    await page.getByLabel('Password').fill('wrongpassword');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/login failed|invalid|incorrect/i).first()).toBeVisible({ timeout: 10000 });
  });
});
