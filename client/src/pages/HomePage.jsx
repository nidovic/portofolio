import { ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button.jsx'
import ProjectCard from '@/components/ProjectCard.jsx'
import ProfileImage from '@/components/ProfileImage.jsx'
import ResumeDownload from '@/components/ResumeDownload.jsx'
import { ROUTES } from '@/constants/routes.js'
import { PROJECTS } from '@/constants/profile.js'
import { localizedText } from '@/lib/localized.js'
import { usePortfolioData } from '@/contexts/usePortfolioData.js'
import { listPortfolioProjects } from '@/repositories/projectRepository.js'

function HomePage() {
  const { t, i18n } = useTranslation()
  const { profile: PROFILE, skills } = usePortfolioData()
  const { state } = useLocation()
  const language = i18n.resolvedLanguage
  const [projects, setProjects] = useState(PROJECTS)
  const [projectsError, setProjectsError] = useState('')
  const featuredSkillGroups = skills.slice(0, 3)
  const demoUrl = projects.find((project) => project.id === 'spreeloop-apps')?.links.find((link) => link.type === 'placeWeb')?.url

  useEffect(() => {
    let active = true
    listPortfolioProjects()
      .then((records) => { if (active) setProjects(records) })
      .catch((error) => { if (active) setProjectsError(error.message) })
    return () => { active = false }
  }, [])

  return (
    <>
      <section className="home-hero page-wrap">
        {state?.contactSubmitted && (
          <p className="form-success" role="status">{t('home.contactSubmitted')}</p>
        )}
        <div className="home-hero__copy">
          <p className="eyebrow"><span className="eyebrow-dot" />{localizedText(PROFILE.title, language)} · {localizedText(PROFILE.location, language)}</p>
          <h1>{PROFILE.shortName}<br /><span>{t('home.titleAccent')}</span></h1>
          <p className="home-hero__intro">{localizedText(PROFILE.summary, language)}</p>
          <div className="home-hero__actions">
            <Button asChild className="action-button action-button--dark" size="lg">
              <Link to={ROUTES.projects}>{t('home.primaryCta')} <ArrowUpRight size={17} /></Link>
            </Button>
            <ResumeDownload compact />
          </div>
          <div className="home-hero__secondary">
            {PROFILE.githubUrl && <a className="text-link" href={PROFILE.githubUrl} target="_blank" rel="noreferrer">{t('home.github')} <ArrowUpRight size={16} aria-hidden="true" /></a>}
            {demoUrl && <a className="text-link" href={demoUrl} target="_blank" rel="noreferrer">{t('home.demo')} <ArrowUpRight size={16} aria-hidden="true" /></a>}
          </div>
        </div>
        <div className="home-hero__visual">
          <div className="portrait-frame">
            <ProfileImage remoteUrl={PROFILE.avatarUrl} alt={`${PROFILE.fullName} — ${localizedText(PROFILE.title, language)}`} fetchPriority="high" />
          </div>
          <div className="portrait-sticker"><Sparkles size={16} /><span>{t('home.note')}</span></div>
          <span className="hero-index">{PROFILE.initials} / {localizedText(PROFILE.location, language)}</span>
        </div>
        <div className="hero-bottomline">
          <span>01 — {String(projects.length).padStart(2, '0')}</span>
          <span>{t('home.languages')}</span>
          <Link to={ROUTES.projects} aria-label={t('home.selectedLink')}><ArrowDownRight size={19} /></Link>
        </div>
      </section>

      <section className="home-stats page-wrap" aria-label={t('home.overview')}>
        <div><strong>{PROFILE.yearsExperience}</strong><span>{t('home.years')}</span></div>
        <div><strong>{PROFILE.applicationCount}</strong><span>{t('home.applications')}</span></div>
      </section>

      {featuredSkillGroups.length > 0 && (
        <section className="home-skills page-wrap" aria-labelledby="home-skills-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-dot" />{t('home.skillsEyebrow')}</p>
              <h2 id="home-skills-title">{t('home.skillsTitle')}</h2>
            </div>
            <Link className="text-link" to={ROUTES.about}>
              {t('home.allSkills')} <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="home-skills__groups">
            {featuredSkillGroups.map((group) => (
              <section className="home-skills__group" key={group.id} aria-label={localizedText(group.label, language)}>
                <h3>{localizedText(group.label, language)}</h3>
                <ul>
                  {group.items.slice(0, 4).map((skill) => <li key={`${group.id}-${skill}`}>{skill}</li>)}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}

      <section className="featured-section page-wrap">
        <div className="section-heading">
          <div><p className="eyebrow"><span className="eyebrow-dot" />{t('home.selectedEyebrow')}</p><h2>{t('home.selected')}</h2></div>
          <Link className="text-link" to={ROUTES.projects}>{t('home.selectedLink')} <ArrowUpRight size={16} /></Link>
        </div>
        {projectsError && <p className="api-notice" role="status">{t('projects.loadFallback', { error: projectsError })}</p>}
        <div className="project-grid project-grid--featured">
          {projects.slice(0, 2).map((project, index) => (
            <ProjectCard key={project.id} project={{ ...project, number: String(index + 1).padStart(2, '0') }} compact />
          ))}
        </div>
      </section>
    </>
  )
}

export default HomePage