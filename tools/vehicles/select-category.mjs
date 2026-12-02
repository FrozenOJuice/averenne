// Review tools also run against archived builds with a category dropdown.
export async function selectCategory(page, id) {
  const group = page.getByLabel("Configuration category");
  if (await group.evaluate((el) => el.tagName === "SELECT")) {
    await group.selectOption(id);
  } else {
    await group.locator(`input[value="${id}"]`).check();
  }
}
