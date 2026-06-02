import { expect, test, type ConsoleMessage, type Page, type TestInfo } from "@playwright/test";

type FragilityPoint = {
  project: string;
  note: string;
};

const fragilityPoints: FragilityPoint[] = [];

test.describe("critical viral room flow", () => {
  test("create, invite, join threshold, vote, reveal and share fallback", async ({ page, context }, testInfo) => {
    const consoleErrors: string[] = [];
    collectConsoleErrors(page, consoleErrors);

    await page.goto("/");
    await waitForHydration(page);
    await assertNoVisualOverflow(page, testInfo, "landing");
    await screenshot(page, testInfo, "01-landing");

    await page.getByRole("button", { name: "Creer une room" }).click();
    await page.getByLabel("Pseudo").fill("Owner");
    await page.getByRole("button", { name: "Lancer" }).click();
    await expect(page.getByRole("heading", { name: "Best of safe" })).toBeVisible();
    await assertNoVisualOverflow(page, testInfo, "created-waiting");
    await screenshot(page, testInfo, "02-created-waiting");

    const inviteUrl = await page.getByLabel("Lien invitation").inputValue();
    expect(inviteUrl).toMatch(/\/room\/room_/);

    const joinPage = await context.newPage();
    collectConsoleErrors(joinPage, consoleErrors);
    await joinPage.goto(inviteUrl);
    await waitForHydration(joinPage);
    await expect(joinPage.getByRole("heading", { name: "Rejoindre" })).toBeVisible();
    await screenshot(joinPage, testInfo, "03-invite-opened");

    await joinMember(joinPage, "Member 2");
    await expect(joinPage.getByText("2 personnes encore.")).toBeVisible();
    await joinPage.goto(inviteUrl);
    await waitForHydration(joinPage);
    await joinMember(joinPage, "Member 3");
    await expect(joinPage.getByText("1 personne encore.")).toBeVisible();
    await joinPage.goto(inviteUrl);
    await waitForHydration(joinPage);
    await joinMember(joinPage, "Member 4");
    await expect(joinPage.getByRole("heading", { name: "Qui a le rire le plus contagieux ?" })).toBeVisible();
    await assertNoVisualOverflow(joinPage, testInfo, "vote-start");
    await screenshot(joinPage, testInfo, "04-vote-start");

    await submitAllVotes(joinPage);
    await expect(joinPage.getByRole("heading", { name: "Resultats" })).toBeVisible();
    await expect(joinPage.getByLabel("Carte de resultat")).toBeVisible();
    await assertNoVisualOverflow(joinPage, testInfo, "reveal");
    await screenshot(joinPage, testInfo, "05-reveal");

    await installShareFallbackProbe(joinPage);
    await joinPage.getByRole("button", { name: "Partager" }).click();
    await expect(joinPage.getByLabel("Options de partage")).toBeVisible();
    await expect(joinPage.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me/);
    await expect(joinPage.getByRole("link", { name: "Telegram" })).toHaveAttribute("href", /t\.me\/share\/url/);
    await assertNoVisualOverflow(joinPage, testInfo, "share-fallback");
    await screenshot(joinPage, testInfo, "06-share-fallback");

    expect(consoleErrors).toEqual([]);
  });
});

test.afterAll(async () => {
  if (fragilityPoints.length === 0) {
    console.log("E2E fragility report: no fragile points detected.");
    return;
  }

  console.log("E2E fragility report:");
  for (const point of fragilityPoints) {
    console.log(`- ${point.project}: ${point.note}`);
  }
});

const submitAllVotes = async (page: Page): Promise<void> => {
  for (let index = 0; index < 4; index += 1) {
    await page.getByRole("radio", { name: "Member 3" }).check();
    await page.getByRole("button", { name: index === 3 ? "Terminer" : "Question suivante" }).click();
  }
};

const joinMember = async (page: Page, pseudo: string): Promise<void> => {
  await page.getByLabel("Pseudo").fill(pseudo);
  await page.getByRole("button", { name: "Entrer" }).click();
};

const waitForHydration = async (page: Page): Promise<void> => {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(500);
};

const installShareFallbackProbe = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    Object.defineProperty(window.navigator, "share", {
      configurable: true,
      value: undefined
    });
    Object.defineProperty(window.navigator, "canShare", {
      configurable: true,
      value: undefined
    });
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => undefined
      }
    });
  });
};

const assertNoVisualOverflow = async (page: Page, testInfo: TestInfo, label: string): Promise<void> => {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const horizontalOverflow = Math.max(root.scrollWidth, body.scrollWidth) - window.innerWidth;
    const verticalOverflow = Math.max(root.scrollHeight, body.scrollHeight) - window.innerHeight;
    const overflowingElements = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.right > window.innerWidth + 1 || rect.left < -1);
      })
      .slice(0, 5)
      .map((element) => element.outerHTML.slice(0, 120));

    return {
      horizontalOverflow,
      verticalOverflow,
      overflowingElements
    };
  });

  if (overflow.horizontalOverflow > 1 || overflow.overflowingElements.length > 0) {
    await testInfo.attach(`overflow-${label}.json`, {
      body: JSON.stringify(overflow, null, 2),
      contentType: "application/json"
    });
  }

  expect(overflow.horizontalOverflow, `${label} has horizontal overflow`).toBeLessThanOrEqual(1);
  expect(overflow.overflowingElements, `${label} has overflowing elements`).toEqual([]);
};

const screenshot = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
  const image = await page.screenshot({ fullPage: true });
  await testInfo.attach(`${testInfo.project.name}-${name}.png`, {
    body: image,
    contentType: "image/png"
  });
};

const collectConsoleErrors = (page: Page, consoleErrors: string[]): void => {
  page.on("console", (message) => {
    if (isUnhandledConsoleError(message)) {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });
};

const isUnhandledConsoleError = (message: ConsoleMessage): boolean => {
  if (message.type() !== "error") {
    return false;
  }

  const text = message.text();
  return !text.includes("Download the React DevTools");
};
