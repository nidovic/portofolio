import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button.jsx'
import { getPortfolioProfile, listSkills } from '@/repositories/portfolioRepository.js'
import { listProjects } from '@/repositories/projectRepository.js'
import { listQualifications } from '@/repositories/qualificationRepository.js'
import { listExperiences } from '@/repositories/experienceRepository.js'

export default function ResumeDownload({ compact = false }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function download() {
    setBusy(true)
    setError('')
    try {
      const [profile, projects, qualifications, skills, experiences, { generateResumePdf }] = await Promise.all([
        getPortfolioProfile(), listProjects(), listQualifications(), listSkills(), listExperiences(),
        import('@/lib/resumePdf.js'),
      ])
      if (!profile?.firstName || !profile?.lastName) throw new Error(t('resume.invalidProfile'))
      const bytes = await generateResumePdf({ profile, projects, qualifications, skills, experiences, siteUrl: window.location.origin })
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'lodovic-feutse-nziko-resume.pdf'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setError(t('resume.error', { error: requestError.message }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {compact
        ? <Button variant="outline" className="action-button action-button--light" size="lg" type="button" onClick={download} disabled={busy}>
          {t(busy ? 'resume.generating' : 'home.resumeCta')} <ArrowDownToLine size={17} />
        </Button>
        : <button className="resume-link" type="button" onClick={download} disabled={busy}>
          <span className="resume-icon"><ArrowDownToLine size={18} /></span>
          <span>{t(busy ? 'resume.generating' : 'about.resume')}<small>PDF</small></span>
          <ArrowUpRight className="resume-arrow" size={18} />
        </button>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}
