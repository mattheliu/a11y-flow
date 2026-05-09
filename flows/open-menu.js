export default async function openMenu({ page }) {
  await page.getByRole('button', { name: 'Account' }).click();
}
