export default async function openCombobox({ page }) {
  await page.getByRole('combobox', { name: 'City' }).click();
}
