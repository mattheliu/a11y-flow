export default async function openDialog({ page }) {
  await page.getByRole('button', { name: 'Edit profile' }).click();
}
