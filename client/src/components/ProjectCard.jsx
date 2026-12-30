import { ArrowUpRight, ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { localizedText } from '@/lib/localized.js'

function ProjectCard({ project, compact = false }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage

  return (
    <article className={`project-card${compact ? ' project-card--compact' : ''}`}>
      <div className={`project-card__image-wrap${project.imageKind === 'logo' ? ' project-card__image-wrap--logo' : ''}`}>
        {project.image
          ? <img className="project-card__image" src={project.image} alt={localizedText(project.imageAlt, language)} loading="lazy" />
          : <div className="project-card__placeholder" aria-hidden="true">{project.name}</div>}
        <span className="project-card__number">{project.number}</span>
      </div>
      <div className="project-card__content">
        <p className="project-card__category">{localizedText(project.category, language)}{localizedText(project.period, language) && ` · ${localizedText(project.period, language)}`}</p>
        <h2>{project.name}</h2>
        <p className="project-card__description">{localizedText(project.description, language)}</p>
        {!compact && (
          <div className="project-card__details">
            {localizedText(project.role, language) && <p><span>{t('projects.role')}</span>{localizedText(project.role, language)}</p>}
            {localizedText(project.challenge, language) && <p><span>{t('projects.challenge')}</span>{localizedText(project.challenge, language)}</p>}
            {localizedText(project.approach, language) && <p><span>{t('projects.approach')}</span>{localizedText(project.approach, language)}</p>}
            {localizedText(project.outcome, language) && <p><span>{t('projects.outcome')}</span>{localizedText(project.outcome, language)}</p>}
            {project.stack.length > 0 && <p><span>{t('projects.stack')}</span>{project.stack.join(' · ')}</p>}
          </div>
        )}
        {!compact && project.links.length > 0 && (
          <div className="project-card__links">
            {project.links.map((link, index) => (
              <a key={`${link.type}-${index}`} href={link.url} target="_blank" rel="noreferrer">
                {t(`projects.linkLabels.${link.type}`)} <ExternalLink size={13} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
        {compact && <ArrowUpRight className="project-card__arrow" size={20} aria-hidden="true" />}
      </div>
    </article>
  )
}

export default ProjectCard