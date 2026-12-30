import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { PortfolioDataProvider } from './PortfolioDataContext.jsx'
import { usePortfolioData } from './usePortfolioData.js'

function DataReadout() {
  const { profile, skills } = usePortfolioData()
  return (
    <div>
      <p>{profile.shortName}</p>
      <p>{profile.title.en}</p>
      {skills.map((group) => <p key={group.id}>{`${group.label.en}: ${group.items.join(', ')}`}</p>)}
    </div>
  )
}

function response(data) {
  return { ok: true, status: 200, json: async () => data }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('uses profile and skills returned by the API', async () => {
  vi.stubGlobal('fetch', vi.fn((url) => Promise.resolve(
    String(url).endsWith('/api/profile')
      ? response({
        firstName: 'Alex',
        lastName: 'Developer',
        shortName: 'Alex Dev',
        title: { en: 'Frontend Engineer', fr: 'Ingénieur frontend' },
      })
      : response([
        { category: 'web', categoryLabel: 'Web', categoryLabelFr: 'Web', name: 'React', sortOrder: 1 },
      ]),
  )))
  render(<PortfolioDataProvider><DataReadout /></PortfolioDataProvider>)
  expect(await screen.findByText('Alex Dev')).toBeTruthy()
  expect(screen.getByText('Frontend Engineer')).toBeTruthy()
  expect(await screen.findByText('Web: React')).toBeTruthy()
})

it('keeps the built-in profile and skills when the API is unreachable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  render(<PortfolioDataProvider><DataReadout /></PortfolioDataProvider>)
  expect(screen.getByText('Lodovic Feutse')).toBeTruthy()
  expect(screen.getByText('Full-Stack & Mobile Software Developer')).toBeTruthy()
  await waitFor(() => expect(screen.getByText(/Mobile: Flutter/)).toBeTruthy())
})
