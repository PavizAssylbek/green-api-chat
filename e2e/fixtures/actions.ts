import { expect, type Page } from '@playwright/test'

export const first = '77000000001'
export const second = '77000000002'
export const token = 'test-token-only'

export function label(phone: string) {
  return '+7 700 000 00 ' + phone.slice(-2)
}

export async function login(page: Page) {
  await page.goto('/')
  await submitCredentials(page)
}

export async function submitCredentials(page: Page) {
  await page.getByLabel('ID инстанса').fill('1000000001')
  await page.getByPlaceholder('apiTokenInstance').fill(token)
  await page.getByRole('button', { name: 'Подключиться' }).click()
}

export async function createChat(page: Page, phone: string) {
  await page.getByRole('button', { name: 'Новый чат' }).click()
  await page.getByLabel('Номер телефона').fill('+' + phone)
  await page.getByRole('button', { name: 'Открыть чат' }).click()
  await expect(page.getByRole('heading', { name: label(phone) })).toBeVisible()
}
