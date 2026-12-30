import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { generateResumePdf } from '../src/lib/resumePdf.js'

const baseUrl = (process.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')
async function get(path) {
  const response = await fetch(`${baseUrl}/api/${path}`)
  if (!response.ok) throw new Error(`Could not load ${path}: HTTP ${response.status}`)
  return response.json()
}

const [profile, projects, qualifications, skills, experiences] = await Promise.all([
  get('profile'), get('projects'), get('qualifications'), get('skills'), get('experiences'),
])
if (!profile?.firstName || !profile?.lastName) throw new Error('Profile information is incomplete.')
const bytes = await generateResumePdf({ profile, projects, qualifications, skills, experiences, siteUrl: process.env.PORTFOLIO_URL })
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../public/lodovic-feutse-nziko-resume.pdf')
await mkdir(dirname(output), { recursive: true })
await writeFile(output, bytes)
console.log(`Résumé generated from the API: ${output}`)
