import { beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from './apiClient.js'
import {
  createSkill, deleteSkill, getPortfolioProfile, listPortfolioSkills, listSkills,
  updatePortfolioProfile, updateSkill,
} from './portfolioRepository.js'

vi.mock('./apiClient.js', () => ({ apiRequest: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

it('reads the public profile and groups database skills by localized category', async () => {
  apiRequest
    .mockResolvedValueOnce({ firstName: 'Lodovic' })
    .mockResolvedValueOnce([
      { _id: '1', category: 'frontend', categoryLabel: 'Front End', categoryLabelFr: 'Front-end', name: 'React', sortOrder: 1 },
      { _id: '2', category: 'frontend', categoryLabel: 'Front End', categoryLabelFr: 'Front-end', name: 'TypeScript', sortOrder: 2 },
      { _id: '3', category: 'backend', categoryLabel: 'Back End', categoryLabelFr: 'Back-end', name: 'Go', sortOrder: 3 },
    ])
  await expect(getPortfolioProfile()).resolves.toMatchObject({ firstName: 'Lodovic' })
  expect(await listPortfolioSkills()).toEqual([
    { id: 'frontend', label: { en: 'Front End', fr: 'Front-end' }, items: ['React', 'TypeScript'] },
    { id: 'backend', label: { en: 'Back End', fr: 'Back-end' }, items: ['Go'] },
  ])
})

it('sends authenticated profile and skill mutations', async () => {
  const profile = { firstName: 'Lodovic' }
  const skill = { slug: 'react', name: 'React' }
  await updatePortfolioProfile(profile, 'token')
  expect(apiRequest).toHaveBeenLastCalledWith('/api/profile', { method: 'PUT', body: profile, token: 'token' })
  await listSkills()
  expect(apiRequest).toHaveBeenLastCalledWith('/api/skills')
  await createSkill(skill, 'token')
  expect(apiRequest).toHaveBeenLastCalledWith('/api/skills', { method: 'POST', body: skill, token: 'token' })
  await updateSkill('id/1', skill, 'token')
  expect(apiRequest).toHaveBeenLastCalledWith('/api/skills/id%2F1', { method: 'PUT', body: skill, token: 'token' })
  await deleteSkill('id/1', 'token')
  expect(apiRequest).toHaveBeenLastCalledWith('/api/skills/id%2F1', { method: 'DELETE', token: 'token' })
})
