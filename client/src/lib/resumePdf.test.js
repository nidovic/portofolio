import { expect, it } from 'vitest'
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib'
import { generateResumePdf } from './resumePdf.js'

it('generates paginated PDFs with clickable links from the supplied data', async () => {
  const projects = Array.from({ length: 30 }, (_, index) => ({
    title: `Project ${index}`, description: 'A project description that may wrap across lines.',
    links: [{ type: 'liveProduct', url: `https://example.test/project-${index}` }],
  }))
  const bytes = await generateResumePdf({
    profile: { firstName: 'Test', lastName: 'Developer', title: { en: 'Engineer' }, summary: { en: 'Summary' }, email: 'test@example.test' },
    projects, experiences: [], skills: [], qualifications: [], siteUrl: 'https://portfolio.example.test',
  })
  const pdf = await PDFDocument.load(bytes)
  expect(pdf.getPageCount()).toBeGreaterThan(1)
  const urls = pdf.getPages().flatMap((page) => {
    const annotations = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray)
    if (!annotations) return []
    return annotations.asArray().map((ref) => {
      const annotation = pdf.context.lookup(ref, PDFDict)
      return annotation.lookup(PDFName.of('A'), PDFDict).lookup(PDFName.of('URI'), PDFString).decodeText()
    })
  })
  expect(urls).toContain('mailto:test@example.test')
  expect(urls).toContain('https://portfolio.example.test/')
  expect(urls).toContain('https://example.test/project-0')
  expect(urls).toContain('https://example.test/project-29')
})
