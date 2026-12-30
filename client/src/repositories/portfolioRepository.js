import { apiRequest } from './apiClient.js'

export function getPortfolioProfile() {
  return apiRequest('/api/profile')
}

export function updatePortfolioProfile(values, token) {
  return apiRequest('/api/profile', { method: 'PUT', body: values, token })
}

export function listSkills() {
  return apiRequest('/api/skills')
}

export function createSkill(values, token) {
  return apiRequest('/api/skills', { method: 'POST', body: values, token })
}

export function updateSkill(id, values, token) {
  return apiRequest(`/api/skills/${encodeURIComponent(id)}`, { method: 'PUT', body: values, token })
}

export function deleteSkill(id, token) {
  return apiRequest(`/api/skills/${encodeURIComponent(id)}`, { method: 'DELETE', token })
}

export async function listPortfolioSkills() {
  const records = await listSkills()
  const groups = new Map()

  for (const skill of records) {
    if (!groups.has(skill.category)) {
      groups.set(skill.category, {
        id: skill.category,
        label: { en: skill.categoryLabel, fr: skill.categoryLabelFr },
        items: [],
        sortOrder: skill.sortOrder,
      })
    }
    groups.get(skill.category).items.push(skill.name)
  }

  return [...groups.values()]
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((group) => ({ id: group.id, label: group.label, items: group.items }))
}
