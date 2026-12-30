import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PageIntro from '@/components/PageIntro.jsx'
import { useAuth } from '@/contexts/useAuth.js'
import { formatPeriod } from '@/lib/period.js'
import {
  createContactRecord, deleteContact, listContacts, updateContact,
} from '@/repositories/contactRepository.js'
import {
  createProject, deleteProject, listProjects, updateProject,
} from '@/repositories/projectRepository.js'
import {
  createQualification, deleteQualification, listQualifications, updateQualification,
} from '@/repositories/qualificationRepository.js'
import { listUsers, updateUserRole } from '@/repositories/userRepository.js'
import { createExperience, deleteExperience, listExperiences, updateExperience } from '@/repositories/experienceRepository.js'
import {
  createSkill, deleteSkill, listSkills, updatePortfolioProfile, updateSkill,
} from '@/repositories/portfolioRepository.js'
import { usePortfolioData } from '@/contexts/usePortfolioData.js'

const resourceFields = {
  contacts: ['firstName', 'lastName', 'email', 'phone', 'message'],
  projects: ['slug', 'title', 'sortOrder', 'startDate', 'endDate', 'description', 'descriptionFr', 'category', 'categoryFr', 'role', 'roleFr', 'challenge', 'challengeFr', 'approach', 'approachFr', 'outcome', 'outcomeFr', 'stack', 'image', 'imageAlt', 'imageAltFr', 'imageKind', 'links'],
  qualifications: ['slug', 'title', 'titleFr', 'sortOrder', 'startDate', 'endDate', 'description', 'descriptionFr', 'institution', 'location', 'locationFr'],
  experiences: ['slug', 'title', 'titleFr', 'employer', 'sortOrder', 'startDate', 'endDate', 'description', 'descriptionFr', 'location', 'locationFr', 'highlights', 'highlightsFr'],
}

const requiredFields = {
  contacts: ['firstName', 'lastName', 'email', 'phone', 'message'],
  projects: ['slug', 'title', 'startDate', 'description'],
  qualifications: ['slug', 'title', 'startDate', 'description'],
  experiences: ['slug', 'title', 'employer', 'startDate', 'description'],
}

const projectLinkTypes = [
  'caseStudy', 'partnerPortal', 'courierPortal', 'liveProduct', 'github', 'android', 'databaseCode', 'orangeMoneyCode', 'mtnMomoCode',
  'placeIos', 'placeAndroid', 'placeWeb', 'courierIos', 'courierAndroid', 'courierWeb',
  'partnerIos', 'partnerAndroid', 'partnerWeb',
]

const api = {
  contacts: { list: listContacts, create: createContactRecord, update: updateContact, remove: deleteContact },
  projects: { list: listProjects, create: createProject, update: updateProject, remove: deleteProject },
  qualifications: { list: listQualifications, create: createQualification, update: updateQualification, remove: deleteQualification },
  experiences: { list: listExperiences, create: createExperience, update: updateExperience, remove: deleteExperience },
}

function emptyValues(resource) {
  return Object.fromEntries(resourceFields[resource].map((field) => [field, field === 'links' ? [] : field === 'sortOrder' ? 1000 : '']))
}

function recordId(record) {
  return record._id || record.id
}

function RecordDetails({ resource, record }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage?.startsWith('fr') ? 'fr' : 'en'
  const period = resource === 'contacts' ? '' : formatPeriod(record, locale)
  const fields = resourceFields[resource].filter((field) => !['firstName', 'lastName', 'title', 'startDate', 'endDate', 'links'].includes(field))
  const links = Array.isArray(record.links) && record.links.length
    ? record.links
    : record.sourceUrl ? [{ type: 'liveProduct', url: record.sourceUrl }] : []

  return (
    <div className="admin-record__content">
      <strong>{record.title || `${record.firstName} ${record.lastName}`}</strong>
      <dl className="admin-record__details">
        {period && <div><dt>{t('admin.period')}</dt><dd>{period}</dd></div>}
        {fields.map((field) => {
          const value = Array.isArray(record[field]) ? record[field].join(', ') : record[field]
          return value || field === 'sortOrder' ? <div key={field}><dt>{t(`admin.fields.${field}`)}</dt><dd>{value ?? 1000}</dd></div> : null
        })}
        {links.length > 0 && <div><dt>{t('admin.fields.links')}</dt><dd>
          <ul className="admin-record__links">
            {links.map((link, index) => {
              let isWebUrl = false
              try { isWebUrl = ['http:', 'https:'].includes(new URL(link.url).protocol) } catch { /* Display invalid legacy URLs as text. */ }
              return <li key={`${link.type}-${index}`}>
                {t(`projects.linkLabels.${link.type}`, { defaultValue: link.type })}: {' '}
                {isWebUrl ? <a href={link.url} target="_blank" rel="noreferrer">{link.url}</a> : link.url}
              </li>
            })}
          </ul>
        </dd></div>}
      </dl>
    </div>
  )
}

function ResourcePanel({ resource, token, canEdit, records, onChanged, setPageError }) {
  const { t } = useTranslation()
  const [editingId, setEditingId] = useState(null)
  const [values, setValues] = useState(() => emptyValues(resource))
  const [legacyPeriod, setLegacyPeriod] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [success, setSuccess] = useState('')

  function startEdit(record) {
    setEditingId(recordId(record))
    setLegacyPeriod(!record.startDate ? record.completionDate || '' : '')
    setValues(Object.fromEntries(resourceFields[resource].map((field) => {
      const value = record[field]
      let fieldValue = value ?? (field === 'sortOrder' ? 1000 : '')
      if (field === 'stack' && Array.isArray(value)) fieldValue = value.join(', ')
      if (['highlights', 'highlightsFr'].includes(field) && Array.isArray(value)) fieldValue = value.join('\n')
      if (field === 'links') {
        const links = Array.isArray(value) && value.length
          ? value
          : record.sourceUrl ? [{ type: 'liveProduct', url: record.sourceUrl }] : []
        fieldValue = links.map((link) => ({ ...link, id: crypto.randomUUID() }))
      }
      return [field, fieldValue]
    })))
    setSuccess('')
  }

  function cancelEdit() {
    setEditingId(null)
    setLegacyPeriod('')
    setValues(emptyValues(resource))
  }

  async function submit(event) {
    event.preventDefault()
    setIsSaving(true)
    setPageError('')
    setSuccess('')
    const body = { ...values }
    try {
      if (resource !== 'contacts') body.sortOrder = Number(body.sortOrder)
      if (resource === 'experiences') {
        for (const field of ['highlights', 'highlightsFr']) body[field] = String(body[field]).split('\n').map((item) => item.trim()).filter(Boolean)
      }
      if (resource === 'projects') {
        body.stack = String(body.stack || '').split(',').map((item) => item.trim()).filter(Boolean)
        if (body.imageKind === '') delete body.imageKind
        body.links = body.links
          .filter((link) => link.type && link.url.trim())
          .map(({ type, url }) => ({ type, url: url.trim() }))
      }
      if (resource !== 'contacts' && body.endDate && (!body.startDate || body.endDate < body.startDate)) {
        throw new Error(t('admin.invalidDateRange'))
      }
      if (editingId) await api[resource].update(editingId, body, token)
      else await api[resource].create(body, token)
      await onChanged()
      setSuccess(t('admin.saved'))
      cancelEdit()
    } catch (error) {
      setPageError(error.message || t('admin.loadError'))
    } finally {
      setIsSaving(false)
    }
  }

  function updateProjectLink(linkId, field, value) {
    setValues((current) => ({
      ...current,
      links: current.links.map((link) => link.id === linkId ? { ...link, [field]: value } : link),
    }))
  }

  function addProjectLink() {
    setValues((current) => ({
      ...current,
      links: [...current.links, { id: crypto.randomUUID(), type: '', url: '' }],
    }))
  }

  function removeProjectLink(linkId) {
    setValues((current) => ({
      ...current,
      links: current.links.filter((link) => link.id !== linkId),
    }))
  }

  async function remove(record) {
    if (!window.confirm(t('admin.confirmDelete'))) return
    setPageError('')
    setSuccess('')
    try {
      await api[resource].remove(recordId(record), token)
      await onChanged()
      setSuccess(t('admin.deleted'))
    } catch (error) {
      setPageError(error.message || t('admin.loadError'))
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section__heading">
        <h2>{t(`admin.resources.${resource}`)}</h2>
        <span>{records.length}</span>
      </div>
      {canEdit && (
        <form className="admin-form" onSubmit={submit}>
          <h3>{t(editingId ? 'admin.editRecord' : 'admin.newRecord')}</h3>
          <div className="admin-form__grid">
            {resourceFields[resource].filter((field) => field !== 'links').map((field) => (
              <label className={`form-field${['description', 'descriptionFr', 'message', 'challenge', 'challengeFr', 'approach', 'approachFr', 'outcome', 'outcomeFr', 'highlights', 'highlightsFr'].includes(field) ? ' admin-field--wide' : ''}`} key={field}>
                <span>{t(`admin.fields.${field}`)}{requiredFields[resource].includes(field) && !(field === 'startDate' && editingId) ? ' *' : ''}</span>
                {field === 'imageKind'
                  ? <select value={values[field]} onChange={(event) => setValues({ ...values, [field]: event.target.value })}>
                    <option value="">{t('admin.defaultImageKind')}</option>
                    <option value="photo">photo</option>
                    <option value="logo">logo</option>
                  </select>
                  : ['description', 'descriptionFr', 'message', 'challenge', 'challengeFr', 'approach', 'approachFr', 'outcome', 'outcomeFr', 'highlights', 'highlightsFr'].includes(field)
                  ? <textarea rows={field === 'message' ? 4 : 3} required={requiredFields[resource].includes(field)} value={values[field]} onChange={(event) => setValues({ ...values, [field]: event.target.value })} />
                    : <input
                  type={field === 'email' ? 'email' : field === 'sortOrder' ? 'number' : ['startDate', 'endDate'].includes(field) ? 'date' : 'text'}
                    required={field === 'sortOrder' || (requiredFields[resource].includes(field) && !(field === 'startDate' && editingId))}
                    min={field === 'sortOrder' ? 0 : field === 'endDate' ? values.startDate || undefined : undefined}
                    value={values[field]}
                    placeholder={field === 'stack' ? t('admin.stackHint') : ''}
                    onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                    />}
                {field === 'startDate' && legacyPeriod && (
                  <small className="admin-field-hint">
                    {t('admin.dateRangeHint', { date: legacyPeriod })}
                  </small>
                )}
                {field === 'endDate' && <small className="admin-field-hint">{t('admin.endDateHint')}</small>}
                {field === 'sortOrder' && <small className="admin-field-hint">{t('admin.sortOrderHint')}</small>}
              </label>
            ))}
            {resource === 'projects' && (
              <fieldset className="project-links-field admin-field--wide">
                <legend>{t('admin.fields.links')}</legend>
                <p className="project-links-hint">{t('admin.linksHint')}</p>
                {values.links.map((link) => (
                  <div className="project-link-row" key={link.id}>
                  <label className="form-field">
                    <span>{t('admin.linkType')}</span>
                    <select required value={link.type} onChange={(event) => updateProjectLink(link.id, 'type', event.target.value)}>
                      <option value="">{t('admin.selectLinkType')}</option>
                      {projectLinkTypes.filter((type) => type === link.type || !values.links.some((item) => item.id !== link.id && item.type === type)).map((type) => (
                        <option key={type} value={type}>{t(`projects.linkLabels.${type}`)}</option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>{t('admin.linkUrl')}</span>
                    <input type="url" required value={link.url} placeholder="https://example.com" onChange={(event) => updateProjectLink(link.id, 'url', event.target.value)} />
                  </label>
                  <button className="project-link-remove" type="button" onClick={() => removeProjectLink(link.id)}>{t('admin.removeLink')}</button>
                  </div>
                ))}
                <button className="project-link-add" type="button" onClick={addProjectLink}>{t('admin.addLink')}</button>
              </fieldset>
            )}
          </div>
          <div className="admin-form__actions">
            <button className="action-button action-button--dark" type="submit" disabled={isSaving}>{isSaving ? t('auth.submitting') : t(editingId ? 'admin.update' : 'admin.create')}</button>
            {editingId && <button className="action-button action-button--light" type="button" onClick={cancelEdit}>{t('admin.cancel')}</button>}
          </div>
        </form>
      )}
      {success && <p className="admin-feedback" role="status">{success}</p>}
      {records.length === 0
        ? <p className="admin-empty">{t('admin.empty')}</p>
        : <ul className="admin-record-list">
          {records.map((record) => (
            <li key={recordId(record)} className="admin-record">
              <RecordDetails resource={resource} record={record} />
              {canEdit && <div className="admin-record__actions">
                <button type="button" onClick={() => startEdit(record)}>{t('admin.edit')}</button>
                <button type="button" onClick={() => remove(record)}>{t('admin.delete')}</button>
              </div>}
            </li>
          ))}
        </ul>}
    </section>
  )
}

const profileFormFields = [
  ['firstName', 'text', false], ['lastName', 'text', false], ['shortName', 'text', false], ['initials', 'text', false],
  ['titleEn', 'text', false], ['profileTitleFr', 'text', false], ['locationEn', 'text', false], ['profileLocationFr', 'text', false],
  ['phone', 'tel', false], ['email', 'email', false], ['githubUrl', 'url', false], ['avatarUrl', 'url', false],
  ['yearsExperience', 'text', false], ['applicationCount', 'text', false],
  ['summaryEn', 'textarea', true], ['summaryFr', 'textarea', true], ['aboutEn', 'textarea', true], ['aboutFr', 'textarea', true],
  ['languagesEn', 'text', false], ['languagesFr', 'text', false],
]

function profileToForm(profile) {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    shortName: profile.shortName,
    initials: profile.initials,
    titleEn: profile.title.en,
    profileTitleFr: profile.title.fr,
    locationEn: profile.location.en,
    profileLocationFr: profile.location.fr,
    phone: profile.phone,
    email: profile.email,
    githubUrl: profile.githubUrl,
    avatarUrl: profile.avatarUrl,
    yearsExperience: profile.yearsExperience,
    applicationCount: profile.applicationCount,
    summaryEn: profile.summary.en,
    summaryFr: profile.summary.fr,
    aboutEn: profile.about.en,
    aboutFr: profile.about.fr,
    languagesEn: profile.languages.en.join(', '),
    languagesFr: profile.languages.fr.join(', '),
  }
}

function profileFormToRecord(values) {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    shortName: values.shortName,
    initials: values.initials,
    title: { en: values.titleEn, fr: values.profileTitleFr },
    location: { en: values.locationEn, fr: values.profileLocationFr },
    phone: values.phone,
    email: values.email,
    githubUrl: values.githubUrl,
    avatarUrl: values.avatarUrl,
    yearsExperience: values.yearsExperience,
    applicationCount: values.applicationCount,
    summary: { en: values.summaryEn, fr: values.summaryFr },
    about: { en: values.aboutEn, fr: values.aboutFr },
    languages: {
      en: values.languagesEn.split(',').map((item) => item.trim()).filter(Boolean),
      fr: values.languagesFr.split(',').map((item) => item.trim()).filter(Boolean),
    },
  }
}

function ProfilePanel({ token, setPageError, onSaved }) {
  const { t } = useTranslation()
  const { profile, refreshProfile } = usePortfolioData()
  const [values, setValues] = useState(() => profileToForm(profile))
  const [isSaving, setIsSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setPageError('')
    onSaved('')
    setIsSaving(true)
    try {
      await updatePortfolioProfile(profileFormToRecord(values), token)
      await refreshProfile()
      onSaved(t('admin.saved'))
    } catch (error) {
      setPageError(error.message || t('admin.loadError'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section__heading"><h2>{t('admin.resources.profile')}</h2></div>
      <p>{t('admin.profileHelp')}</p>
      <form className="admin-form" onSubmit={submit}>
        <div className="admin-form__grid">
          {profileFormFields.map(([field, type, wide]) => (
            <label className={`form-field${wide ? ' admin-field--wide' : ''}`} key={field}>
              <span>{t(`admin.fields.${field}`)}{['firstName', 'lastName', 'shortName', 'initials', 'email'].includes(field) ? ' *' : ''}</span>
              {type === 'textarea'
                ? <textarea required={['summaryEn', 'summaryFr'].includes(field)} rows="4" value={values[field]} onChange={(event) => setValues({ ...values, [field]: event.target.value })} />
                : <input
                  type={type}
                  required={['firstName', 'lastName', 'shortName', 'initials', 'email'].includes(field)}
                  value={values[field]}
                  onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                />}
            </label>
          ))}
        </div>
        <div className="admin-form__actions">
          <button className="action-button action-button--dark" type="submit" disabled={isSaving}>
            {isSaving ? t('auth.submitting') : t('admin.update')}
          </button>
        </div>
      </form>
    </section>
  )
}

const emptySkill = {
  slug: '', name: '', categoryKey: '', categoryLabel: '', categoryLabelFr: '', sortOrder: 0,
}

const skillFields = ['slug', 'name', 'categoryKey', 'categoryLabel', 'categoryLabelFr', 'sortOrder']

function SkillPanel({ token, setPageError }) {
  const { t } = useTranslation()
  const { refreshSkills } = usePortfolioData()
  const [records, setRecords] = useState([])
  const [values, setValues] = useState(emptySkill)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadSkills = useCallback(async () => {
    const result = await listSkills()
    setRecords(result)
    return result
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(listSkills)
      .then((result) => {
        if (active) {
          setRecords(result)
          setError('')
        }
      })
      .catch((requestError) => { if (active) setError(requestError.message || t('admin.loadError')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loadSkills, t])

  function startEdit(skill) {
    setEditingId(skill._id)
    setValues(Object.fromEntries(skillFields.map((field) => [field, (field === 'categoryKey' ? skill.category : skill[field]) ?? ''])))
    setSuccess('')
  }

  function cancelEdit() {
    setEditingId(null)
    setValues(emptySkill)
  }

  async function submit(event) {
    event.preventDefault()
    setIsSaving(true)
    setPageError('')
    setError('')
    setSuccess('')
    const body = { ...values, category: values.categoryKey, sortOrder: Number(values.sortOrder) }
    delete body.categoryKey
    try {
      if (editingId) await updateSkill(editingId, body, token)
      else await createSkill(body, token)
      await Promise.all([loadSkills(), refreshSkills()])
      setSuccess(t('admin.saved'))
      cancelEdit()
    } catch (requestError) {
      setError(requestError.message || t('admin.loadError'))
    } finally {
      setIsSaving(false)
    }
  }

  async function remove(skill) {
    if (!window.confirm(t('admin.confirmDelete'))) return
    setError('')
    setSuccess('')
    try {
      await deleteSkill(skill._id, token)
      await Promise.all([loadSkills(), refreshSkills()])
      setSuccess(t('admin.deleted'))
    } catch (requestError) {
      setError(requestError.message || t('admin.loadError'))
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section__heading">
        <h2>{t('admin.resources.skills')}</h2>
        {!loading && !error && <span>{records.length}</span>}
      </div>
      <p>{t('admin.skillsHelp')}</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      {loading && <p role="status">{t('admin.loading')}</p>}
      <form className="admin-form" onSubmit={submit}>
        <h3>{t(editingId ? 'admin.editRecord' : 'admin.newRecord')}</h3>
        <div className="admin-form__grid">
          {skillFields.map((field) => (
            <label className="form-field" key={field}>
              <span>{t(`admin.fields.${field}`)} *</span>
              <input
                type={field === 'sortOrder' ? 'number' : 'text'}
                min={field === 'sortOrder' ? 0 : undefined}
                required
                value={values[field]}
                onChange={(event) => setValues({ ...values, [field]: event.target.value })}
              />
              {field === 'sortOrder' && <small className="admin-field-hint">{t('admin.sortOrderHint')}</small>}
            </label>
          ))}
        </div>
        <div className="admin-form__actions">
          <button className="action-button action-button--dark" type="submit" disabled={isSaving}>
            {isSaving ? t('auth.submitting') : t(editingId ? 'admin.update' : 'admin.create')}
          </button>
          {editingId && <button className="action-button action-button--light" type="button" onClick={cancelEdit}>{t('admin.cancel')}</button>}
        </div>
      </form>
      {success && <p className="admin-feedback" role="status">{success}</p>}
      {records.length === 0 && !loading
        ? <p className="admin-empty">{t('admin.empty')}</p>
        : <ul className="admin-record-list">
          {records.map((skill) => (
            <li key={skill._id} className="admin-record">
              <div className="admin-record__content">
                <strong>{skill.name}</strong>
                <p>{skill.categoryLabel} · {skill.categoryLabelFr} · {skill.category} · {t('admin.fields.sortOrder')}: {skill.sortOrder ?? 0}</p>
              </div>
              <div className="admin-record__actions">
                <button type="button" onClick={() => startEdit(skill)}>{t('admin.edit')}</button>
                <button type="button" onClick={() => remove(skill)}>{t('admin.delete')}</button>
              </div>
            </li>
          ))}
        </ul>}
    </section>
  )
}

function UsersPanel({ token, currentUserId }) {
  const { t, i18n } = useTranslation()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    listUsers(token)
      .then((result) => { if (active) setUsers(result) })
      .catch(() => { if (active) setError(t('admin.usersLoadError')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, t])

  async function changeRole(user) {
    const promoting = user.role === 'user'
    if (!window.confirm(t(promoting ? 'admin.confirmPromote' : 'admin.confirmDemote', { name: user.name, email: user.email }))) return
    setError('')
    setSuccess('')
    setUpdatingId(recordId(user))
    try {
      const updated = await updateUserRole(recordId(user), promoting ? 'admin' : 'user', token)
      setUsers((current) => current.map((item) => recordId(item) === recordId(updated) ? updated : item))
      setSuccess(t(promoting ? 'admin.promoted' : 'admin.demoted', { name: updated.name }))
    } catch (requestError) {
      setError(requestError.status === 401 ? t('admin.sessionExpired') : requestError.status === 403 ? t('admin.accessChanged') : t('admin.promoteError'))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section__heading"><h2>{t('admin.resources.users')}</h2>{!loading && !error && <span>{users.length}</span>}</div>
      {loading && <p role="status">{t('admin.loadingUsers')}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
      {success && <p className="admin-feedback" role="status">{success}</p>}
      {!loading && !error && users.length === 0 && <p className="admin-empty">{t('admin.empty')}</p>}
      {!loading && users.length > 0 && <ul className="admin-record-list">
        {users.map((user) => <li key={recordId(user)} className="admin-record">
          <div className="admin-record__content">
            <strong>{user.name}</strong>
            <dl className="admin-record__details">
              <div><dt>{t('admin.fields.email')}</dt><dd>{user.email}</dd></div>
              <div><dt>{t('admin.accountRole')}</dt><dd>{t(user.role === 'admin' ? 'admin.administrator' : 'admin.user')}</dd></div>
              {user.createdAt && <div><dt>{t('admin.createdAt')}</dt><dd>{new Date(user.createdAt).toLocaleDateString(i18n.resolvedLanguage)}</dd></div>}
            </dl>
          </div>
          {recordId(user) !== currentUserId && <div className="admin-record__actions">
            <button type="button" disabled={updatingId !== null} onClick={() => changeRole(user)}>
              {updatingId === recordId(user) ? t('admin.promoting') : t(user.role === 'user' ? 'admin.promote' : 'admin.demote')}
            </button>
          </div>}
        </li>)}
      </ul>}
    </section>
  )
}

function AdminPage() {
  const { t } = useTranslation()
  const { token, user, isAdmin, refreshUser } = useAuth()
  const { profile, refreshExperiences } = usePortfolioData()
  const [records, setRecords] = useState({ contacts: [], projects: [], qualifications: [], experiences: [] })
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [pageError, setPageError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [roleReady, setRoleReady] = useState(false)
  const [roleError, setRoleError] = useState('')

  useEffect(() => {
    let active = true
    async function checkRole() {
      try {
        await refreshUser()
        if (active) {
          setRoleError('')
          setRoleReady(true)
        }
      } catch (error) {
        if (active) {
          setRoleReady(false)
          setRoleError(error.status === 401 ? t('admin.sessionExpired') : t('admin.roleCheckError'))
        }
      }
    }
    checkRole()
    window.addEventListener('focus', checkRole)
    return () => {
      active = false
      window.removeEventListener('focus', checkRole)
    }
  }, [refreshUser, t])

  const loadRecords = useCallback(async () => {
    const [contacts, projects, qualifications, experiences] = await Promise.all([
      listContacts(token),
      listProjects(),
      listQualifications(),
      listExperiences(),
    ])
    setRecords({ contacts, projects, qualifications, experiences })
    setReady(true)
  }, [token])

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(loadRecords)
      .catch((error) => {
        if (active) setPageError(error.message || t('admin.loadError'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [loadRecords, t])

  return (
    <div className="page-wrap inner-page admin-page">
      <PageIntro eyebrow={t('admin.eyebrow')} title={t('admin.title')} description={t('admin.intro', { name: user.name, role: isAdmin ? t('admin.administrator') : t('admin.user') })} />
      {roleError && <p className="field-error" role="alert">{roleError}</p>}
      {!roleReady && !roleError && <p role="status">{t('admin.checkingRole')}</p>}
      {roleReady && !isAdmin && <p className="admin-notice">{t('admin.readOnly')}</p>}
      {loading && <p role="status">{t('admin.loading')}</p>}
      {pageError && <p className="field-error" role="alert">{pageError}</p>}
      {roleReady && !loading && ready && Object.keys(api).map((resource) => (
        <ResourcePanel
          key={resource}
          resource={resource}
          token={token}
          canEdit={isAdmin}
          records={records[resource]}
          onChanged={resource === 'experiences' ? async () => { await Promise.all([loadRecords(), refreshExperiences()]) } : loadRecords}
          setPageError={setPageError}
        />
      ))}
      {roleReady && isAdmin && <ProfilePanel key={profile.updatedAt || profile.email} token={token} setPageError={setPageError} onSaved={setProfileSuccess} />}
      {roleReady && isAdmin && profileSuccess && <p className="admin-feedback" role="status">{profileSuccess}</p>}
      {roleReady && isAdmin && <SkillPanel token={token} setPageError={setPageError} />}
      {roleReady && isAdmin && <UsersPanel token={token} currentUserId={recordId(user)} />}
    </div>
  )
}

export default AdminPage
