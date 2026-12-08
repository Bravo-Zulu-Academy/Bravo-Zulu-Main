// Fly a check ride until it's passed: answers it has seen are remembered (the app marks the right
// answer after each question), so a second go passes.
const known = {};
module.exports = async function checkRide(page, base, lessonId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.goto(base + "#lesson-" + lessonId);
    await page.waitForTimeout(400);
    await page.click('.step[data-step="ride"]');
    await page.waitForTimeout(200);
    for (let i = 0; i < 14; i++) {
      const q = await page.locator("#qText").textContent({ timeout: 1500 }).catch(() => null);
      if (!q) break;
      const btns = page.locator(".ride .choices .choice");
      const n = await btns.count();
      let pick = 0;
      for (let k = 0; k < n; k++) if ((await btns.nth(k).locator("span").nth(1).textContent()) === known[q]) pick = k;
      await btns.nth(pick).click();
      const right = page.locator(".ride .choices .choice.correct span:nth-child(2)");
      if (await right.count()) known[q] = await right.first().textContent();
      await page.locator(".ride .btn-go").click();
      await page.waitForTimeout(60);
    }
    const result = (await page.locator(".debrief h2").textContent({ timeout: 3000 }).catch(() => "")).trim();
    if (/passed|Perfect/i.test(result)) return result;
  }
  return "not passed";
};
