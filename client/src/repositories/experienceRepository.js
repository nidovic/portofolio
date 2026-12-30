import { apiRequest } from './apiClient.js'
import { localizedPeriod } from '@/lib/period.js'

export function listExperiences() {
  return apiRequest('/api/experiences')
}

export async function listPortfolioExperiences() {
  const records = await listExperiences()
  return records.map((record) => ({
    id: record.slug || record._id,
    title: { en: record.title, fr: record.titleFr || record.title },
    employer: record.employer,
    location: { en: record.location, fr: record.locationFr || record.location },
    period: localizedPeriod(record),
    summary: { en: record.description, fr: record.descriptionFr || record.description },
    highlights: { en: record.highlights || [], fr: record.highlightsFr || [] },
  }))
}

export function createExperience(values, token) {
  return apiRequest('/api/experiences', { method: 'POST', body: values, token })
}

export function updateExperience(id, values, token) {
  return apiRequest(`/api/experiences/${encodeURIComponent(id)}`, { method: 'PUT', body: values, token })
}

export function deleteExperience(id, token) {
  return apiRequest(`/api/experiences/${encodeURIComponent(id)}`, { method: 'DELETE', token })
}
