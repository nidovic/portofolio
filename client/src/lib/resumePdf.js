import { PDFArray, PDFDocument, PDFName, PDFString, StandardFonts, rgb } from 'pdf-lib'
import { formatPeriod } from './period.js'
import { translations } from '../i18n/translations.js'

const pageSize = [595.28, 841.89]
const margin = 44
const width = pageSize[0] - margin * 2
const black = rgb(0.1, 0.13, 0.15)
const gray = rgb(0.31, 0.34, 0.36)
const blue = rgb(0.1, 0.29, 0.48)
const rule = rgb(0.72, 0.75, 0.77)

export async function generateResumePdf({ profile, experiences, projects, skills, qualifications, siteUrl }) {
  const document = await PDFDocument.create()
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)
  const fullName = `${profile.firstName} ${profile.lastName}`.trim()
  document.setTitle(`${fullName} - Resume`)
  document.setAuthor(fullName)

  function safeText(value, font = regular) {
    return Array.from(String(value ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/·/g, '|'))
      .map((character) => {
        try {
          font.encodeText(character)
          return character
        } catch {
          return character.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '')
        }
      }).join('')
  }

  let page
  let y
  function nextPage() {
    page = document.addPage(pageSize)
    y = pageSize[1] - margin
    if (document.getPageCount() > 1) {
      page.drawText(safeText(fullName.toUpperCase(), bold), { x: margin, y, size: 9, font: bold, color: gray })
      y -= 18
    }
  }
  function ensure(height) {
    if (y - height < 46) nextPage()
  }
  function wrap(text, font, size, availableWidth) {
    const words = safeText(text, font).trim().split(/\s+/).filter(Boolean)
    const lines = []
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= availableWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > availableWidth && line) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    if (line) lines.push(line)
    return lines
  }
  function paragraph(text, { size = 9, font = regular, color = black, indent = 0, after = 4, bullet = false } = {}) {
    const lines = wrap(text, font, size, width - indent - (bullet ? 12 : 0))
    for (const [index, line] of lines.entries()) {
      ensure(13)
      if (bullet && index === 0) page.drawText('-', { x: margin + indent, y, size, font, color })
      page.drawText(line, { x: margin + indent + (bullet ? 12 : 0), y, size, font, color })
      y -= 12
    }
    if (lines.length) y -= after
  }
  function section(title) {
    ensure(40)
    y -= 5
    page.drawText(title.toUpperCase(), { x: margin, y, size: 10, font: bold, color: blue })
    y -= 6
    page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, thickness: 0.6, color: rule })
    y -= 15
  }
  function textLink(label, url, x, baseline, size = 8.5) {
    let parsed
    try { parsed = new URL(url) } catch { return 0 }
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) return 0
    const text = safeText(label)
    const textWidth = regular.widthOfTextAtSize(text, size)
    page.drawText(text, { x, y: baseline, size, font: regular, color: blue })
    page.drawLine({ start: { x, y: baseline - 1 }, end: { x: x + textWidth, y: baseline - 1 }, thickness: 0.4, color: blue })
    const annotation = document.context.register(document.context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [x, baseline - 2, x + textWidth, baseline + size + 2],
      Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(parsed.href) },
    }))
    let annotations = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray)
    if (!annotations) {
      annotations = document.context.obj([])
      page.node.set(PDFName.of('Annots'), annotations)
    }
    annotations.push(annotation)
    return textWidth
  }
  function linksRow(links, indent = 0) {
    const valid = links.filter(({ label, url }) => label && url)
    let x = margin + indent
    let hasLink = false
    for (const { label, url } of valid) {
      const size = 8.5
      const labelWidth = regular.widthOfTextAtSize(safeText(label), size)
      ensure(13)
      if (x + labelWidth > pageSize[0] - margin && hasLink) {
        y -= 13
        ensure(13)
        x = margin + indent
      }
      const drawn = textLink(label, url, x, y, size)
      if (drawn) {
        x += drawn + 13
        hasLink = true
      }
    }
    if (hasLink) y -= 17
  }

  nextPage()
  paragraph(fullName.toUpperCase(), { font: bold, size: 18, after: 3 })
  paragraph(profile.title?.en, { font: bold, size: 10, color: blue, after: 3 })
  paragraph([profile.location?.en, profile.phone].filter(Boolean).join('  |  '), { size: 9, color: gray, after: 2 })
  linksRow([
    { label: profile.email, url: profile.email && `mailto:${profile.email}` },
    { label: 'GitHub', url: profile.githubUrl },
    { label: 'Portfolio', url: siteUrl },
  ])
  section('Professional Summary')
  paragraph(profile.summary?.en)

  if (experiences.length) section('Work Experience')
  for (const experience of experiences) {
    ensure(40)
    paragraph([experience.title, experience.employer, formatPeriod(experience, 'en')].filter(Boolean).join(' | '), { font: bold, size: 9.5, after: 1 })
    paragraph(experience.location, { color: gray, after: 1 })
    paragraph(experience.description, { after: 2 })
    for (const item of experience.highlights || []) paragraph(item, { bullet: true, after: 1 })
    y -= 3
  }

  if (projects.length) section('Key Projects')
  for (const [index, project] of projects.entries()) {
    if (projects.length >= 6 && index >= 2 && document.getPageCount() === 1 && y < 275) {
      nextPage()
      section('Key Projects (continued)')
    }
    ensure(40)
    paragraph(project.title, { font: bold, size: 9.5, after: 1 })
    paragraph(project.description, { after: 2 })
    const projectLinks = project.links?.length ? project.links : project.sourceUrl ? [{ type: 'liveProduct', url: project.sourceUrl }] : []
    linksRow(projectLinks.map((link) => ({
      label: translations.en.projects.linkLabels[link.type] || link.type,
      url: link.url,
    })))
  }

  if (skills.length) section('Technical Skills')
  const groups = new Map()
  for (const skill of skills) {
    if (!groups.has(skill.category)) groups.set(skill.category, { label: skill.categoryLabel, items: [] })
    groups.get(skill.category).items.push(skill.name)
  }
  for (const group of groups.values()) paragraph(`${group.label}: ${group.items.join(', ')}`, { after: 2 })

  if (qualifications.length) section('Education')
  for (const qualification of qualifications) {
    ensure(40)
    paragraph([qualification.title, formatPeriod(qualification, 'en')].filter(Boolean).join(' | '), { font: bold, after: 1 })
    paragraph([qualification.institution, qualification.location].filter(Boolean).join(' | '), { color: gray, after: 1 })
    paragraph(qualification.description, { after: 3 })
  }

  for (const [index, current] of document.getPages().entries()) {
    current.drawLine({ start: { x: margin, y: 33 }, end: { x: pageSize[0] - margin, y: 33 }, thickness: 0.5, color: rule })
    current.drawText(safeText(`${fullName} | ${index + 1} / ${document.getPageCount()}`), { x: margin, y: 20, size: 7.5, font: regular, color: gray })
  }
  return document.save()
}
