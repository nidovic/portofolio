import { useCallback, useEffect, useMemo, useState } from 'react'
import { EXPERIENCE, PROFILE, SKILLS } from '@/constants/profile.js'
import { getPortfolioProfile, listPortfolioSkills } from '@/repositories/portfolioRepository.js'
import { listPortfolioExperiences } from '@/repositories/experienceRepository.js'
import { PortfolioDataContext } from './portfolioDataContext.js'

function normalizeProfile(record) {
  return {
    ...PROFILE,
    ...record,
    title: { ...PROFILE.title, ...record.title },
    location: { ...PROFILE.location, ...record.location },
    summary: { ...PROFILE.summary, ...record.summary },
    about: { ...PROFILE.about, ...record.about },
    languages: { ...PROFILE.languages, ...record.languages },
    fullName: `${record.firstName || PROFILE.firstName} ${record.lastName || PROFILE.lastName}`.trim(),
    phoneHref: record.phone === undefined ? PROFILE.phoneHref : `tel:${record.phone.replace(/[^\d+]/g, '')}`,
  }
}

export function PortfolioDataProvider({ children }) {
  const [profile, setProfile] = useState(PROFILE)
  const [skills, setSkills] = useState(SKILLS)
  const [experiences, setExperiences] = useState(EXPERIENCE)

  const refreshProfile = useCallback(async () => {
    const record = await getPortfolioProfile()
    const nextProfile = normalizeProfile(record)
    setProfile(nextProfile)
    return nextProfile
  }, [])

  const refreshSkills = useCallback(async () => {
    const nextSkills = await listPortfolioSkills()
    setSkills(nextSkills)
    return nextSkills
  }, [])

  const refreshExperiences = useCallback(async () => {
    const records = await listPortfolioExperiences()
    setExperiences(records)
    return records
  }, [])

  useEffect(() => {
    let active = true
    getPortfolioProfile()
      .then((record) => { if (active) setProfile(normalizeProfile(record)) })
      .catch(() => { if (active) setProfile(PROFILE) })
    listPortfolioSkills()
      .then((records) => { if (active) setSkills(records) })
      .catch(() => { if (active) setSkills(SKILLS) })
    listPortfolioExperiences()
      .then((records) => { if (active) setExperiences(records) })
      .catch(() => { if (active) setExperiences(EXPERIENCE) })
    return () => { active = false }
  }, [])

  const value = useMemo(() => ({
    profile,
    skills,
    experiences,
    refreshProfile,
    refreshSkills,
    refreshExperiences,
  }), [profile, skills, experiences, refreshProfile, refreshSkills, refreshExperiences])

  return <PortfolioDataContext.Provider value={value}>{children}</PortfolioDataContext.Provider>
}
