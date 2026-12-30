import { useContext } from 'react'
import { EXPERIENCE, PROFILE, SKILLS } from '@/constants/profile.js'
import { PortfolioDataContext } from './portfolioDataContext.js'

export function usePortfolioData() {
  return useContext(PortfolioDataContext) || {
    profile: PROFILE,
    skills: SKILLS,
    experiences: EXPERIENCE,
    refreshProfile: async () => PROFILE,
    refreshSkills: async () => SKILLS,
    refreshExperiences: async () => EXPERIENCE,
  }
}
