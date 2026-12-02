import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:8082", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(2500);
await page.getByLabel("Sign in with Google").click();
// Supabase redirects to Google; wait for the accounts.google.com page.
await page.waitForURL(/accounts\.google\.com/, { timeout: 30000 });
console.log("landed on:", page.url().slice(0, 90));
await page.screenshot({ path: "D:/TwoPlus/design-shots/google-oauth-e2e.png" });
await browser.close();
console.log("E2E OK");
