import { expect, test, type Page } from "@playwright/test";
import { generateShelfPhoto } from "./fixtures/generate";

/**
 * The whole Shelfshare loop, end to end, with two real browser contexts:
 *
 *   Alice (owner)    signs up -> scans a shelf -> lists every book -> shares
 *   Bob   (borrower) opens the share link -> signs up mid-flow -> requests
 *   both             chat, accept, return, and settle credits
 *
 * Everything runs against a real `next dev` server (see playwright.config.ts)
 * with the deterministic offline recognizer, so no network or API key is
 * involved.
 */

/** Unique per run so re-runs never collide on the unique email index. */
const RUN_ID = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const ALICE = {
  name: "Owner Alice",
  email: `alice-${RUN_ID}@example.com`,
  password: "ownerpass123",
};
const BOB = {
  name: "Borrower Bob",
  email: `bob-${RUN_ID}@example.com`,
  password: "borrowerpass123",
};

const SIGNUP_GRANT = 3;
const LISTING_CREDIT_CAP = 10;

let shelfPhotoPath: string;

test.beforeAll(async () => {
  shelfPhotoPath = await generateShelfPhoto();
});

/**
 * components/AuthForms.tsx renders a tab toggle *and* a submit button that
 * share the same accessible name, so "Create account" matches twice: index 0
 * is the tab that switches the form, index 1 is the real submit button.
 */
async function signUp(page: Page, user: typeof ALICE) {
  const createAccount = page.getByRole("button", { name: "Create account" });
  await createAccount.first().click();

  await page.getByLabel("Your name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);

  await expect(createAccount).toHaveCount(2);
  await createAccount.nth(1).click();
}

/** Reads the big "🪙 <n>" balance off /credits (not the header pill). */
async function readCredits(page: Page): Promise<number> {
  await page.goto("/credits");
  await expect(page.getByRole("heading", { name: "Credits" })).toBeVisible();
  const balance = page.locator("main p").filter({ hasText: /^🪙\s*\d+$/ }).first();
  const text = (await balance.innerText()).trim();
  const digits = text.match(/(\d+)/);
  expect(digits, `expected a numeric credit balance, got "${text}"`).not.toBeNull();
  return Number(digits![1]);
}

test("owner lists a scanned shelf, neighbour borrows it, and credits settle", async ({
  browser,
}) => {
  const ownerContext = await browser.newContext();
  const borrowerContext = await browser.newContext();
  const a = await ownerContext.newPage(); // Alice, the owner
  const b = await borrowerContext.newPage(); // Bob, the borrower

  try {
    // ---------------------------------------------------------------------
    // 1. Alice signs up
    // ---------------------------------------------------------------------
    await a.goto("/");
    await expect(a.getByRole("heading", { name: "Shelfshare" })).toBeVisible();

    await signUp(a, ALICE);
    await a.waitForURL("**/library");
    await expect(a.getByRole("heading", { name: "Your library" })).toBeVisible();
    // Brand-new accounts get the signup grant and nothing else.
    expect(await readCredits(a)).toBe(SIGNUP_GRANT);

    // ---------------------------------------------------------------------
    // 2. Alice scans a shelf photo
    // ---------------------------------------------------------------------
    await a.goto("/scan");
    await expect(a.getByRole("heading", { name: "Scan a shelf" })).toBeVisible();

    // The file input is visually hidden behind an "Open camera" button;
    // setInputFiles drives it directly, exactly as a camera pick would.
    await a.locator('input[type="file"]').setInputFiles(shelfPhotoPath);

    await a.waitForURL("**/scan/*/review");
    await expect(a.getByRole("heading", { name: "Review your shelf" })).toBeVisible();

    // The mock recognizer returns 6-12 books, deterministic per image bytes.
    const detectedRows = a.locator("ul > li");
    const detectedCount = await detectedRows.count();
    expect(detectedCount).toBeGreaterThanOrEqual(6);
    expect(detectedCount).toBeLessThanOrEqual(12);

    // ---------------------------------------------------------------------
    // 3. Alice marks everything lendable and commits the scan
    // ---------------------------------------------------------------------
    await a.getByLabel("Mark all lendable").check();
    await expect(a.getByLabel("Mark all lendable")).toBeChecked();

    const addButton = a.getByRole("button", { name: /Add \d+ books? to library/ });
    await expect(addButton).toBeVisible();
    await expect(addButton).toHaveText(new RegExp(`Add ${detectedCount} books? to library`));
    await addButton.click();

    await a.waitForURL("**/library");
    await expect(a.getByRole("heading", { name: "Your library" })).toBeVisible();
    await expect(a.getByText(`${detectedCount} lendable`)).toBeVisible();

    // Every newly listed book pays +1, capped at 10 lifetime listing credits.
    const expectedAfterListing = SIGNUP_GRANT + Math.min(detectedCount, LISTING_CREDIT_CAP);
    const aliceAfterListing = await readCredits(a);
    expect(aliceAfterListing).toBe(expectedAfterListing);

    // ---------------------------------------------------------------------
    // 4. Alice grabs her share link
    // ---------------------------------------------------------------------
    await a.goto("/library");
    await expect(a.getByText("Share your library")).toBeVisible();
    const shareUrl = (
      await a.locator("p", { hasText: /^https?:\/\/\S+\/l\/\S+$/ }).first().innerText()
    ).trim();
    expect(shareUrl).toMatch(/^http:\/\/localhost:\d+\/l\/.+$/);

    // ---------------------------------------------------------------------
    // 5. Bob (signed out) opens the share link and picks a book
    // ---------------------------------------------------------------------
    await b.goto(shareUrl);
    await expect(b.getByRole("heading", { name: /library$/ })).toBeVisible();
    await expect(b.getByText(`${detectedCount} books available to borrow`)).toBeVisible();

    // Spines/cards are <button title="Title — Author"> (em dash), or just
    // "Title" when the book has no author.
    const firstSpine = b.locator("button[title]").first();
    await expect(firstSpine).toBeVisible();
    const spineTitleAttr = (await firstSpine.getAttribute("title")) ?? "";
    const bookTitle = spineTitleAttr.split(" — ")[0]!;
    expect(bookTitle.length).toBeGreaterThan(0);

    await firstSpine.click();
    // Book detail modal, with the signed-out call to action in its footer.
    await expect(b.getByRole("heading", { name: bookTitle })).toBeVisible();
    // `exact` matters: the page header also reads "N books available to borrow".
    await expect(b.getByText("Available to borrow", { exact: true })).toBeVisible();

    const signInCta = b.getByRole("link", { name: "Sign in to request a borrow" });
    await expect(signInCta).toBeVisible();
    // The CTA must round-trip back to this exact book after auth.
    const ctaHref = (await signInCta.getAttribute("href")) ?? "";
    expect(ctaHref).toMatch(/^\/\?next=/);
    expect(decodeURIComponent(ctaHref)).toContain("?book=");

    // ---------------------------------------------------------------------
    // 6. Bob signs up mid-flow and is returned to the book he was looking at
    // ---------------------------------------------------------------------
    await signInCta.click();
    await b.waitForURL(/\/\?next=/);
    await signUp(b, BOB);

    await b.waitForURL(/\/l\/[^/]+\?book=/);
    // The borrow panel should have auto-reopened, without Bob re-finding
    // the book: same modal, now with the request form instead of the CTA.
    await expect(b.getByRole("heading", { name: bookTitle })).toBeVisible();
    const messageBox = b.locator('textarea[name="message"]');
    await expect(messageBox).toBeVisible();

    // ---------------------------------------------------------------------
    // 7. Bob sends the borrow request (escrows 1 credit)
    // ---------------------------------------------------------------------
    const openingMessage = "Hi! Could I borrow this next week?";
    await messageBox.fill(openingMessage);
    await b.getByRole("button", { name: /Borrow Request/ }).click();

    // The server action redirects straight into the conversation thread.
    await b.waitForURL("**/requests/*");
    await expect(b).toHaveURL(/\/requests\/[^/]+$/);
    await expect(b.getByText("Awaiting response")).toBeVisible();
    await expect(b.getByText(openingMessage)).toBeVisible();

    // ---------------------------------------------------------------------
    // 8. Alice finds the request in her inbox and accepts it
    // ---------------------------------------------------------------------
    await a.goto("/requests");
    await expect(a.getByRole("heading", { name: "Requests" })).toBeVisible();
    const inboxRow = a.getByRole("link").filter({ hasText: bookTitle }).first();
    await expect(inboxRow).toBeVisible();
    await expect(inboxRow).toContainText("pending");
    await expect(inboxRow).toContainText(BOB.name);
    await inboxRow.click();

    await a.waitForURL("**/requests/*");
    await expect(a).toHaveURL(/\/requests\/[^/]+$/);
    // Bob's opening message is already in the thread on Alice's side.
    await expect(a.getByText(openingMessage)).toBeVisible();

    await a.getByRole("button", { name: "Accept" }).click();
    await expect(a.getByText("Borrowed — on loan")).toBeVisible();
    await expect(a.getByRole("button", { name: "Mark returned" })).toBeVisible();

    // ---------------------------------------------------------------------
    // 9. Alice replies; Bob receives it via polling, with no reload
    // ---------------------------------------------------------------------
    const reply = "Sure, swing by Saturday!";
    await a.locator('textarea[placeholder="Message…"]').fill(reply);
    await a.getByRole("button", { name: "Send" }).click();
    await expect(a.getByText(reply)).toBeVisible();

    // components/ChatThread.tsx polls every 5s — give it a couple of ticks,
    // but never touch Bob's page in between: this asserts real delivery.
    await expect(b.getByText(reply)).toBeVisible({ timeout: 15_000 });

    // ---------------------------------------------------------------------
    // 10. Alice marks the loan returned
    // ---------------------------------------------------------------------
    await a.getByRole("button", { name: "Mark returned" }).click();
    await expect(a.getByText("Returned")).toBeVisible();
    await expect(a.getByRole("button", { name: "Mark returned" })).toHaveCount(0);

    // ---------------------------------------------------------------------
    // 11. Credits settle: the escrowed credit moves borrower -> lender
    // ---------------------------------------------------------------------
    // Bob paid 1 credit into escrow and never gets it back, because the loan
    // completed rather than being declined or cancelled.
    expect(await readCredits(b)).toBe(SIGNUP_GRANT - 1);

    // Alice keeps her listing bonuses and gains the return payout on top.
    const aliceFinal = await readCredits(a);
    expect(aliceFinal).toBeGreaterThan(aliceAfterListing);
    expect(aliceFinal).toBe(aliceAfterListing + 1);
    await expect(a.getByText("Book returned — payout")).toBeVisible();
  } finally {
    await ownerContext.close();
    await borrowerContext.close();
  }
});
