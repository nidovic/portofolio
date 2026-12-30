import { useEffect, useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, GraduationCap, Medal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageIntro from '@/components/PageIntro.jsx'
import { ROUTES } from '@/constants/routes.js'
import { EDUCATION } from '@/constants/profile.js'
import { localizedText } from '@/lib/localized.js'
import { listPortfolioQualifications } from '@/repositories/qualificationRepository.js'
import { usePortfolioData } from '@/contexts/usePortfolioData.js'

const entryIcons = { degree: GraduationCap, certificate: Medal, work: BriefcaseBusiness }

function TimelineEntry({ entry, type, language }) {
  const Icon = entryIcons[type]
  const title = localizedText(entry.title, language)
  const place = entry.institution
    ? `${entry.institution} · ${localizedText(entry.location, language)}`
    : `${entry.employer} · ${localizedText(entry.location, language)}`
  const detail = entry.detail ?? entry.summary

  return (
    <article className="timeline-entry">
      <span className="timeline-entry__date">{localizedText(entry.period, language)}</span>
      <span className="timeline-entry__icon"><Icon size={18} aria-hidden="true" /></span>
      <div>
        <h3>{title}</h3>
        <p className="timeline-entry__place">{place}</p>
        <p className="timeline-entry__detail">{localizedText(detail, language)}</p>
      </div>
    </article>
  )
}

function EducationPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const { experiences } = usePortfolioData()
  const [qualifications, setQualifications] = useState(EDUCATION)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [apiLoaded, setApiLoaded] = useState(false)

  useEffect(() => {
    let isMounted = true

    listPortfolioQualifications()
      .then((records) => {
        if (isMounted) {
          setQualifications(records)
          setApiLoaded(true)
        }
      })
      .catch((error) => {
        if (isMounted) setLoadError(error.message)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <div className="page-wrap inner-page">
      <PageIntro eyebrow={t('education.eyebrow')} title={t('education.title')} description={t('education.intro')} />
      {loading && <p role="status">{t('education.loading')}</p>}
      {loadError && <p className="api-notice" role="status">{t('education.loadFallback', { error: loadError })}</p>}
      {apiLoaded && qualifications.length === 0 && <p className="api-notice">{t('education.empty')}</p>}
      <section className="timeline-section">
        <h2>{t('education.educationLabel')}</h2>
        <div className="timeline-list">
          {qualifications.map((entry) => <TimelineEntry key={entry.id || entry.slug || entry._id || entry.institution} entry={entry} type="degree" language={language} />)}
        </div>
      </section>
      <section className="timeline-section timeline-section--work">
        <h2>{t('education.experienceLabel')}</h2>
        <div className="timeline-list">
          {experiences.map((entry) => <TimelineEntry key={entry.id || entry.employer} entry={entry} type="work" language={language} />)}
        </div>
      </section>
      <p className="learning-note">{t('education.note')}</p>
      <Link className="page-next-link" to={ROUTES.services}>{t('nav.services')} <ArrowUpRight size={17} /></Link>
    </div>
  )
}

export default EducationPage