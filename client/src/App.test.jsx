import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext.jsx'
import { PortfolioDataProvider } from '@/contexts/PortfolioDataContext.jsx'
import i18n from '@/i18n.js'
import App from './App.jsx'

const userRecord = { _id: 'user-1', name: 'Test User', role: 'user' }
const adminRecord = { _id: 'admin-1', name: 'Test Admin', role: 'admin' }

function response(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data }
}

function openApp(path) {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>)
}

function setSession(user) {
  sessionStorage.setItem('portfolio-access-token', 'test-token')
  sessionStorage.setItem('portfolio-user', JSON.stringify(user))
}

beforeEach(async () => {
  sessionStorage.clear()
  localStorage.clear()
  await i18n.changeLanguage('en')
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', vi.fn(async () => response([])))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('portfolio navigation and public content', () => {
  it.each(['/', '/about'])('uses a local profile picture on %s and falls back to the profile URL', async (path) => {
    fetch.mockImplementation(async (url) => String(url).endsWith('/api/profile')
      ? response({ avatarUrl: 'https://example.test/portrait.jpg' })
      : response([]))
    render(<MemoryRouter initialEntries={[path]}><AuthProvider><PortfolioDataProvider><App /></PortfolioDataProvider></AuthProvider></MemoryRouter>)
    const image = await screen.findByRole('img', { name: /Lodovic Rothney Feutse Nziko/ })
    expect(image.getAttribute('src')).toBe('/profile.jpg')
    fireEvent.error(image)
    await waitFor(() => expect(image.getAttribute('src')).toBe('https://example.test/portrait.jpg'))
  })

  it('presents the full-stack profile and provides a direct résumé download', () => {
    openApp('/')
    expect(screen.getByText('Full-stack software developer with more than five years of experience building responsive web interfaces, backend APIs, and cross-platform mobile products. My work includes React, TypeScript, Go, and Node.js, along with cloud infrastructure, payment integrations, offline-first systems, and automated delivery. I work in both English and French.')).toBeTruthy()
    expect(screen.getByRole('button', { name: /download résumé/i })).toBeTruthy()
  })

  it('generates a résumé from fresh API data when requested', async () => {
    const user = userEvent.setup()
    const NativeURL = URL
    vi.stubGlobal('URL', Object.assign(class extends NativeURL {}, {
      createObjectURL: vi.fn(() => 'blob:resume'),
      revokeObjectURL: vi.fn(),
    }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    fetch.mockImplementation(async (url) => String(url).endsWith('/api/profile')
      ? response({ firstName: 'Current', lastName: 'Profile', title: { en: 'Developer' }, summary: { en: 'Updated summary' } })
      : response([]))
    openApp('/')
    await user.click(screen.getByRole('button', { name: /download résumé/i }))
    await waitFor(() => expect(click).toHaveBeenCalled())
    expect(URL.createObjectURL).toHaveBeenCalled()
    expect(fetch.mock.calls.some(([url]) => String(url).endsWith('/api/experiences'))).toBe(true)
  })

  it('shows an error when the résumé cannot be generated from the API', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(async (url) => String(url).endsWith('/api/profile')
      ? response({ error: 'Unavailable' }, 503)
      : response([]))
    openApp('/')
    await user.click(screen.getByRole('button', { name: /download résumé/i }))
    expect((await screen.findByRole('alert')).textContent).toContain('Could not generate the résumé')
  })

  it('previews database skills on the homepage and links to the full About page', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/skills')) {
        return response([
          { category: 'frontend', categoryLabel: 'Front End', categoryLabelFr: 'Front-end', name: 'React', sortOrder: 1 },
          { category: 'frontend', categoryLabel: 'Front End', categoryLabelFr: 'Front-end', name: 'TypeScript', sortOrder: 2 },
          { category: 'backend', categoryLabel: 'Back End', categoryLabelFr: 'Back-end', name: 'Go', sortOrder: 3 },
        ])
      }
      return response([])
    })
    openApp('/')
    expect(await screen.findByRole('heading', { name: 'A few tools I work with' })).toBeTruthy()
    expect(await screen.findByText('Front End')).toBeTruthy()
    expect(screen.getByText('React')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See all skills' }).getAttribute('href')).toBe('/about')
  })

  it('uses the first two projects returned by the API on the homepage', async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/projects')) {
        return response([
          { _id: 'p1', title: 'First priority', description: 'First project' },
          { _id: 'p2', title: 'Second priority', description: 'Second project' },
          { _id: 'p3', title: 'Third priority', description: 'Third project' },
        ])
      }
      return response([])
    })
    openApp('/')
    expect(await screen.findByRole('heading', { name: 'First priority' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Second priority' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Third priority' })).toBeNull()
  })

  it('links to GitHub and the configured Spreeloop demo on the homepage', async () => {
    fetch.mockImplementation(async (url) => String(url).endsWith('/api/projects')
      ? response([{ slug: 'spreeloop-apps', title: 'Spreeloop', description: 'Delivery', links: [{ type: 'placeWeb', url: 'https://example.test/demo' }] }])
      : response([]))
    openApp('/')
    expect(screen.getByRole('link', { name: 'GitHub' }).getAttribute('href')).toBe('https://github.com/nidovic')
    expect((await screen.findByRole('link', { name: 'Spreeloop Place demo' })).getAttribute('href')).toBe('https://example.test/demo')
  })

  it('navigates to projects and reports an empty API result', async () => {
    const user = userEvent.setup()
    openApp('/')
    await user.click(screen.getByRole('link', { name: /explore my work/i }))
    expect(await screen.findByText('No projects have been added yet.')).toBeTruthy()
    expect(document.title).toContain('Projects')
  })

  it('shows a project from the API and its external link', async () => {
    fetch.mockResolvedValue(response([{ _id: 'p1', title: 'API project', description: 'Useful app', stack: ['React'], sourceUrl: 'https://example.test' }]))
    openApp('/projects')
    expect(await screen.findByRole('heading', { name: 'API project' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /visit project/i }).getAttribute('href')).toBe('https://example.test')
  })

  it('shows localized case-study details and source links', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue(response([{
      _id: 'p1', title: 'Case study', description: 'Project',
      challenge: 'Test reliably', challengeFr: 'Tester de façon fiable',
      approach: 'Use a fake service', approachFr: 'Utiliser un service fake',
      outcome: 'Apps released', outcomeFr: 'Applications publiées',
      links: [{ type: 'databaseCode', url: 'https://example.test/code' }],
    }]))
    openApp('/projects')
    expect(await screen.findByText('Test reliably')).toBeTruthy()
    expect(screen.getByText('Use a fake service')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Database package · GitHub' }).getAttribute('href')).toBe('https://example.test/code')
    await user.click(screen.getByRole('button', { name: 'FR' }))
    expect(screen.getByText('Tester de façon fiable')).toBeTruthy()
    expect(screen.getByText('Utiliser un service fake')).toBeTruthy()
  })

  it('displays distinct app links from the API without an empty project image', async () => {
    fetch.mockResolvedValue(response([{
      _id: 'p1', title: 'Spreeloop', description: 'Delivery apps',
      links: [
        { type: 'placeIos', url: 'https://example.test/place' },
        { type: 'courierAndroid', url: 'https://example.test/courier' },
      ],
    }]))
    openApp('/projects')
    const project = (await screen.findByRole('heading', { name: 'Spreeloop' })).closest('article')
    expect(within(project).getByRole('link', { name: 'Place · iOS' }).getAttribute('href')).toBe('https://example.test/place')
    expect(within(project).getByRole('link', { name: 'Courier · Android' }).getAttribute('href')).toBe('https://example.test/courier')
    expect(within(project).queryByRole('img')).toBeNull()
  })

  it('shows fallback content and a visible error when projects cannot load', async () => {
    fetch.mockRejectedValue(new Error('offline'))
    openApp('/projects')
    expect(await screen.findByText(/Could not load projects from the API/)).toBeTruthy()
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
  })

  it('shows qualifications and handles an empty response', async () => {
    fetch.mockResolvedValue(response([{ _id: 'q1', title: 'Computer science', institution: 'College', description: 'Studies', location: 'Toronto' }]))
    const { unmount } = openApp('/education')
    expect(await screen.findByRole('heading', { name: 'Computer science' })).toBeTruthy()
    unmount()
    fetch.mockResolvedValue(response([]))
    openApp('/education')
    expect(await screen.findByText('No qualifications have been added yet.')).toBeTruthy()
  })

  it('displays saved qualifications when the API fails', async () => {
    fetch.mockRejectedValue(new Error('offline'))
    openApp('/education')
    expect(await screen.findByText(/Could not load qualifications from the API/)).toBeTruthy()
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
  })

  it('opens the about and contact pages through navigation', async () => {
    const user = userEvent.setup()
    openApp('/')
    await user.click(screen.getByRole('link', { name: 'About' }))
    expect(await screen.findByRole('button', { name: /Download résumé/ })).toBeTruthy()
    await user.click(screen.getByRole('link', { name: 'Contact' }))
    expect(await screen.findByRole('button', { name: 'Send message' })).toBeTruthy()
  })

  it('switches language, updates metadata and persists the preference', async () => {
    const user = userEvent.setup()
    openApp('/')
    await user.click(screen.getByRole('button', { name: 'FR' }))
    expect(screen.getByRole('link', { name: 'Accueil' })).toBeTruthy()
    expect(screen.getByText('Du front-end aux API.')).toBeTruthy()
    expect(screen.getByRole('button', { name: /télécharger le CV/i })).toBeTruthy()
    expect(document.documentElement.lang).toBe('fr')
    expect(localStorage.getItem('portfolio-language')).toBe('fr')
  })

  it('opens the mobile navigation and closes it on navigation', async () => {
    const user = userEvent.setup()
    openApp('/')
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull()
    const menu = screen.getByRole('button', { name: 'Open navigation' })
    await user.click(menu)
    expect(menu.getAttribute('aria-expanded')).toBe('true')
    await user.click(screen.getByRole('link', { name: 'Services' }))
    expect(await screen.findByRole('heading', { name: /From mobile apps to production systems/ })).toBeTruthy()
    expect(menu.getAttribute('aria-expanded')).toBe('false')
  })

  it('redirects unauthenticated dashboard visitors to sign-in and returns after authentication', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/signin')) return response({ token: 'test-token', user: userRecord })
      if (url.endsWith('/api/auth/me')) return response(userRecord)
      return response([])
    })
    openApp('/dashboard?tab=profile')
    expect(await screen.findByRole('heading', { name: 'Sign in to your account.' })).toBeTruthy()
    await user.type(screen.getByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Portfolio dashboard' })).toBeTruthy()
  })
})

describe('authentication and dashboard', () => {
  it('lets an administrator edit experience achievements', async () => {
    const user = userEvent.setup()
    const experience = {
      _id: 'exp-1', slug: 'developer', title: 'Developer', employer: 'Company',
      description: 'Work summary', completionDate: '2021 - 2026', highlights: ['First achievement'], sortOrder: 1,
    }
    setSession(adminRecord)
    fetch.mockImplementation(async (url, options = {}) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/experiences/exp-1') && options.method === 'PUT') {
        Object.assign(experience, JSON.parse(options.body))
        return response(experience)
      }
      if (url.endsWith('/api/experiences')) return response([{ ...experience }])
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Work experience' })
    const section = within(heading.closest('section'))
    await section.findByText('Developer')
    await user.click(section.getByRole('button', { name: 'Edit' }))
    await user.clear(section.getByLabelText('Achievements (English, one per line)'))
    await user.type(section.getByLabelText('Achievements (English, one per line)'), 'First{enter}Second')
    await user.click(section.getByRole('button', { name: 'Save changes' }))
    expect(await section.findByText('Record saved.')).toBeTruthy()
    expect(experience.highlights).toEqual(['First', 'Second'])
  })

  it('lets an administrator update the profile and add a skill', async () => {
    const user = userEvent.setup()
    const skills = [{
      _id: 'skill-1',
      slug: 'react',
      name: 'React',
      category: 'frontend',
      categoryLabel: 'Front End',
      categoryLabelFr: 'Front-end',
      sortOrder: 1,
    }]
    fetch.mockImplementation(async (url, options = {}) => {
      const path = String(url)
      const body = options.body ? JSON.parse(options.body) : {}
      if (path.endsWith('/api/auth/me')) return response(adminRecord)
      if (path.endsWith('/api/skills') && options.method === 'POST') {
        const created = { _id: 'skill-2', ...body }
        skills.push(created)
        return response(created, 201)
      }
      if (path.endsWith('/api/skills')) return response(skills)
      if (path.endsWith('/api/profile') && options.method === 'PUT') return response(body)
      return response([])
    })
    setSession(adminRecord)
    openApp('/dashboard')

    const profileSection = (await screen.findByRole('heading', { name: 'Profile information' })).closest('section')
    await user.clear(within(profileSection).getByLabelText(/First name/))
    await user.type(within(profileSection).getByLabelText(/First name/), 'Lodovic Updated')
    await user.click(within(profileSection).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/profile'),
        expect.objectContaining({ method: 'PUT' }),
      )
    })

    const skillsSection = (await screen.findByRole('heading', { name: 'Skills' })).closest('section')
    await user.type(within(skillsSection).getByLabelText(/Slug/), 'typescript')
    await user.type(within(skillsSection).getByLabelText(/Skill name/), 'TypeScript')
    await user.type(within(skillsSection).getByLabelText(/Category key/), 'frontend')
    await user.type(within(skillsSection).getByLabelText(/Category label \(English\)/), 'Front End')
    await user.type(within(skillsSection).getByLabelText(/Category label \(French\)/), 'Front-end')
    await user.clear(within(skillsSection).getByLabelText(/Display order/))
    await user.type(within(skillsSection).getByLabelText(/Display order/), '2')
    await user.click(within(skillsSection).getByRole('button', { name: 'Create' }))
    expect(await within(skillsSection).findByText('TypeScript')).toBeTruthy()
  })

  it('validates sign-up fields without sending a request', async () => {
    const user = userEvent.setup()
    openApp('/sign-up')
    await user.click(await screen.findByRole('button', { name: 'Sign up' }))
    expect(await screen.findAllByText('This field is required.')).toHaveLength(3)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows an incorrect-credentials error without storing a session', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue(response({ error: 'Bad credentials' }, 401))
    openApp('/sign-in')
    await user.type(await screen.findByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'incorrect')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toContain('That email and password do not match')
    expect(sessionStorage.getItem('portfolio-access-token')).toBeNull()
  })

  it.each([
    [400, 'Some of the information is not valid'],
    [409, 'An account with this email already exists'],
    [429, 'There have been too many attempts'],
    [500, 'The server had a problem completing your request'],
  ])('explains sign-in failure for HTTP %s', async (status, message) => {
    const user = userEvent.setup()
    fetch.mockResolvedValue(response({ error: 'Request failed', details: [{ field: 'email' }] }, status))
    openApp('/sign-in')
    await user.type(await screen.findByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toContain(message)
    if (status === 400) expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
  })

  it('creates an account and stores the returned session', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/signup')) return response({ token: 'test-token', user: userRecord }, 201)
      if (url.endsWith('/api/auth/me')) return response(userRecord)
      return response([])
    })
    openApp('/sign-up')
    await user.type(await screen.findByLabelText('Name'), 'Alex Example')
    await user.type(screen.getByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText(/Only administrators can create/)).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBe('test-token')
  })

  it('signs in, loads read-only records and signs out', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/signin')) return response({ token: 'test-token', user: userRecord })
      if (url.endsWith('/api/auth/me')) return response(userRecord)
      return response([])
    })
    openApp('/sign-in')
    await user.type(await screen.findByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText(/Only administrators can create, edit, or delete/)).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBe('test-token')
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to your account.' })).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBeNull()
  })

  it('clears malformed stored sessions', async () => {
    sessionStorage.setItem('portfolio-access-token', 'test-token')
    sessionStorage.setItem('portfolio-user', '{invalid')
    openApp('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Sign in to your account.' })).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBeNull()
  })

  it('lets an administrator promote another user after confirmation', async () => {
    const user = userEvent.setup()
    setSession(adminRecord)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/users/user-1')) return response({ ...userRecord, email: 'alex@example.test', role: 'admin' })
      if (url.endsWith('/api/users')) return response([{ ...userRecord, email: 'alex@example.test' }])
      return response([])
    })
    openApp('/dashboard')
    const promote = await screen.findByRole('button', { name: 'Make administrator' })
    await user.click(promote)
    expect(await screen.findByText(/Test User is now an administrator/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove administrator access' })).toBeTruthy()
    const users = screen.getByRole('heading', { name: 'Users' }).closest('section')
    expect(within(users).getByText('alex@example.test')).toBeTruthy()
  })

  it('lets an administrator remove another administrator’s access', async () => {
    const user = userEvent.setup()
    setSession(adminRecord)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/users/user-1')) return response({ ...userRecord, email: 'alex@example.test', role: 'user' })
      if (url.endsWith('/api/users')) return response([{ ...userRecord, email: 'alex@example.test', role: 'admin', createdAt: '2024-01-01' }])
      return response([])
    })
    openApp('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Remove administrator access' }))
    expect(await screen.findByText(/Administrator access removed from Test User/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Make administrator' })).toBeTruthy()
  })

  it('creates, edits and deletes a contact through the administrator dashboard', async () => {
    const user = userEvent.setup()
    const contacts = []
    setSession(adminRecord)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockImplementation(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/contacts') && options.method === 'POST') {
        contacts.push({ _id: 'contact-1', ...JSON.parse(options.body) })
        return response(contacts[0], 201)
      }
      if (url.endsWith('/api/contacts/contact-1') && options.method === 'PUT') {
        Object.assign(contacts[0], JSON.parse(options.body))
        return response(contacts[0])
      }
      if (url.endsWith('/api/contacts/contact-1') && options.method === 'DELETE') {
        contacts.pop()
        return response(null, 204)
      }
      if (url.endsWith('/api/contacts')) return response([...contacts])
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Contact submissions' })
    const section = within(heading.closest('section'))
    await user.type(section.getByLabelText(/First name/), 'Alex')
    await user.type(section.getByLabelText(/Last name/), 'Tester')
    await user.type(section.getByLabelText(/Email/), 'alex@example.test')
    await user.type(section.getByLabelText(/Phone/), '+14165550123')
    await user.type(section.getByLabelText(/Message/), 'Hello')
    await user.click(section.getByRole('button', { name: 'Create' }))
    expect(await section.findByText('Alex Tester')).toBeTruthy()
    await user.click(section.getByRole('button', { name: 'Edit' }))
    await user.clear(section.getByLabelText(/First name/))
    await user.type(section.getByLabelText(/First name/), 'Sam')
    await user.click(section.getByRole('button', { name: 'Save changes' }))
    expect(await section.findByText('Sam Tester')).toBeTruthy()
    await user.click(section.getByRole('button', { name: 'Delete' }))
    expect(await section.findByText('Record deleted.')).toBeTruthy()
    expect(contacts).toHaveLength(0)
  })

  it('reports role verification failure and clears an expired session', async () => {
    setSession(adminRecord)
    fetch.mockImplementation(async (url) => url.endsWith('/api/auth/me')
      ? response({ error: 'Expired' }, 401)
      : response([]))
    openApp('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Sign in to your account.' })).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBeNull()
  })

  it('reports a sign-out request failure but still removes the local session', async () => {
    const user = userEvent.setup()
    setSession(userRecord)
    fetch.mockImplementation(async (url) => url.endsWith('/api/auth/signout')
      ? Promise.reject(new Error('offline'))
      : response([]))
    openApp('/')
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText(/server could not confirm the request/)).toBeTruthy()
    expect(sessionStorage.getItem('portfolio-access-token')).toBeNull()
  })

  it('displays an access-check failure rather than granting edit rights', async () => {
    setSession(adminRecord)
    fetch.mockImplementation(async (url) => url.endsWith('/api/auth/me')
      ? response({ error: 'Unavailable' }, 503)
      : response([]))
    openApp('/dashboard')
    expect(await screen.findByText(/Could not verify your access/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull()
  })

  it('reports record loading failures', async () => {
    setSession(userRecord)
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/me')) return response(userRecord)
      if (url.endsWith('/api/contacts')) return response({ error: 'Records unavailable' }, 503)
      return response([])
    })
    openApp('/dashboard')
    expect(await screen.findByText('Records unavailable')).toBeTruthy()
  })

  it('cancels a role change and reports permission errors', async () => {
    const user = userEvent.setup()
    setSession(adminRecord)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/users/user-1')) return response({ error: 'Forbidden' }, 403)
      if (url.endsWith('/api/users')) return response([{ ...userRecord, email: 'alex@example.test' }])
      return response([])
    })
    openApp('/dashboard')
    const promote = await screen.findByRole('button', { name: 'Make administrator' })
    await user.click(promote)
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/api/users/user-1'))).toBe(false)
    await user.click(promote)
    expect(await screen.findByText(/Your administrator access has changed/)).toBeTruthy()
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('edits a legacy project with typed links and a new date range', async () => {
    const user = userEvent.setup()
    const project = {
      _id: 'p1', slug: 'legacy', title: 'Legacy project', description: 'Earlier project',
      completionDate: '2021', sourceUrl: 'https://example.test', stack: ['React'],
    }
    setSession(adminRecord)
    fetch.mockImplementation(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/projects/p1') && options.method === 'PUT') {
        Object.assign(project, JSON.parse(options.body))
        return response(project)
      }
      if (url.endsWith('/api/projects')) return response([{ ...project }])
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Projects' })
    const section = within(heading.closest('section'))
    await section.findByText('Legacy project')
    await user.click(section.getByRole('button', { name: 'Edit' }))
    expect(section.getByText(/Previously saved period: 2021/)).toBeTruthy()
    await user.clear(section.getByLabelText(/Display order/))
    await user.type(section.getByLabelText(/Display order/), '3')
    fireEvent.change(section.getByLabelText(/Start date/), { target: { value: '2024-01-02' } })
    fireEvent.change(section.getByLabelText(/End date/), { target: { value: '2024-03-05' } })
    await user.click(section.getByRole('button', { name: 'Add a link' }))
    const types = section.getAllByLabelText('Link type')
    await user.selectOptions(types[1], 'github')
    const urls = section.getAllByLabelText('URL')
    await user.type(urls[1], 'https://github.com/example/project')
    await user.click(section.getByRole('button', { name: 'Save changes' }))
    expect(await section.findByText('Record saved.')).toBeTruthy()
    expect(project.stack).toEqual(['React'])
    expect(project.links).toEqual([
      { type: 'liveProduct', url: 'https://example.test' },
      { type: 'github', url: 'https://github.com/example/project' },
    ])
    expect(project.startDate).toBe('2024-01-02')
    expect(project.sortOrder).toBe(3)
  })

  it('does not delete a record when confirmation is cancelled and reports save errors', async () => {
    const user = userEvent.setup()
    setSession(adminRecord)
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    fetch.mockImplementation(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/contacts/c1') && options.method === 'PUT') return response({ error: 'Could not save' }, 500)
      if (url.endsWith('/api/contacts')) return response([{ _id: 'c1', firstName: 'Alex', lastName: 'Tester', email: 'alex@example.test', phone: '123456789', message: 'Hello' }])
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Contact submissions' })
    const section = within(heading.closest('section'))
    await section.findByText('Alex Tester')
    await user.click(section.getByRole('button', { name: 'Delete' }))
    expect(fetch.mock.calls.some(([, options]) => options.method === 'DELETE')).toBe(false)
    await user.click(section.getByRole('button', { name: 'Edit' }))
    await user.click(section.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Could not save')).toBeTruthy()
    await user.click(section.getByRole('button', { name: 'Cancel' }))
    expect(section.getByRole('button', { name: 'Create' })).toBeTruthy()
  })

  it('validates project dates and creates a project after correcting them', async () => {
    const user = userEvent.setup()
    let created
    setSession(adminRecord)
    fetch.mockImplementation(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/projects') && options.method === 'POST') {
        created = JSON.parse(options.body)
        return response({ _id: 'p2', ...created }, 201)
      }
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Projects' })
    const section = within(heading.closest('section'))
    await user.type(section.getByLabelText(/Slug/), 'new-project')
    await user.type(section.getByLabelText(/Title \(English\)/), 'New project')
    await user.type(section.getByLabelText(/Description \(English\)/), 'Useful work')
    await user.type(section.getByLabelText(/Technology stack/), 'React, Node.js, ')
    fireEvent.change(section.getByLabelText(/Start date/), { target: { value: '2024-02-01' } })
    fireEvent.change(section.getByLabelText(/End date/), { target: { value: '2024-01-01' } })
    fireEvent.submit(section.getByRole('button', { name: 'Create' }).closest('form'))
    expect(await screen.findByText(/end date that is not earlier/)).toBeTruthy()
    expect(created).toBeUndefined()
    fireEvent.change(section.getByLabelText(/End date/), { target: { value: '2024-03-01' } })
    await user.click(section.getByRole('button', { name: 'Add a link' }))
    await user.click(section.getByRole('button', { name: 'Remove' }))
    await user.click(section.getByRole('button', { name: 'Create' }))
    expect(await section.findByText('Record saved.')).toBeTruthy()
    expect(created.stack).toEqual(['React', 'Node.js'])
    expect(created.links).toEqual([])
    expect(created.imageKind).toBeUndefined()
  })

  it('renders invalid legacy links as text and reports user-list errors', async () => {
    setSession(adminRecord)
    fetch.mockImplementation(async (url) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/users')) return response({ error: 'Users unavailable' }, 503)
      if (url.endsWith('/api/projects')) return response([{ _id: 'p1', title: 'Legacy', links: [{ type: 'github', url: 'javascript:unsafe' }], startDate: '2024-01-01', endDate: '2024-02-01' }])
      return response([])
    })
    openApp('/dashboard')
    expect(await screen.findByText(/Could not load users/)).toBeTruthy()
    const legacy = await screen.findByText(/javascript:unsafe/)
    expect(within(legacy.closest('li')).queryByRole('link')).toBeNull()
  })

  it('explains a network failure during sign-up', async () => {
    const user = userEvent.setup()
    fetch.mockRejectedValue(new Error('offline'))
    openApp('/sign-up')
    await user.type(await screen.findByLabelText('Name'), 'Alex Example')
    await user.type(screen.getByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect((await screen.findByRole('alert')).textContent).toContain('could not connect to the portfolio server')
  })

  it('reports an unexpected sign-up failure', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue(response({ error: 'Unexpected' }, 418))
    openApp('/sign-up')
    await user.type(await screen.findByLabelText('Name'), 'Alex Example')
    await user.type(screen.getByLabelText('Email address'), 'alex@example.test')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Please check your information and try again')
  })

  it('reports a failed deletion and keeps the record visible', async () => {
    const user = userEvent.setup()
    setSession(adminRecord)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fetch.mockImplementation(async (url, options) => {
      if (url.endsWith('/api/auth/me')) return response(adminRecord)
      if (url.endsWith('/api/contacts/c1') && options.method === 'DELETE') return response({ error: 'Delete failed' }, 500)
      if (url.endsWith('/api/contacts')) return response([{ _id: 'c1', firstName: 'Alex', lastName: 'Tester' }])
      return response([])
    })
    openApp('/dashboard')
    const heading = await screen.findByRole('heading', { name: 'Contact submissions' })
    const section = within(heading.closest('section'))
    await section.findByText('Alex Tester')
    await user.click(section.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Delete failed')).toBeTruthy()
    expect(section.getByText('Alex Tester')).toBeTruthy()
  })
})
