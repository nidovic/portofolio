import { EXPERIENCE, PROFILE, SKILLS } from '../client/src/constants/profile.js'
import Experience from '../server/models/experience.model.js'
import Profile from '../server/models/profile.model.js'
import Skill from '../server/models/skill.model.js'

export async function seedProfileAndSkills() {
  await Profile.updateOne(
    { key: 'main' },
    {
      $setOnInsert: {
        key: 'main',
        firstName: PROFILE.firstName,
        lastName: PROFILE.lastName,
        shortName: PROFILE.shortName,
        initials: PROFILE.initials,
        title: PROFILE.title,
        location: PROFILE.location,
        phone: PROFILE.phone,
        email: PROFILE.email,
        githubUrl: PROFILE.githubUrl,
        avatarUrl: PROFILE.avatarUrl,
        resumePath: PROFILE.resumePath,
        yearsExperience: PROFILE.yearsExperience,
        applicationCount: PROFILE.applicationCount,
        summary: PROFILE.summary,
        about: PROFILE.about,
        languages: PROFILE.languages,
      },
    },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true },
  )

  let skillCount = 0
  for (const [groupIndex, group] of SKILLS.entries()) {
    for (const [skillIndex, name] of group.items.entries()) {
      const skillSlug = name.toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      const slug = `${group.id}-${skillSlug}`
      await Skill.updateOne(
        { slug },
        {
          $setOnInsert: {
            slug,
            category: group.id,
            categoryLabel: group.label.en,
            categoryLabelFr: group.label.fr,
            name,
            sortOrder: groupIndex * 100 + skillIndex,
          },
        },
        { upsert: true, runValidators: true, setDefaultsOnInsert: true },
      )
      skillCount += 1
    }
  }

  await seedExperiences()
  console.info(`Profile initialized; ${skillCount} skills added when missing.`)
}

export async function seedExperiences() {
  for (const [index, experience] of EXPERIENCE.entries()) {
    const slug = `experience-${index + 1}`
    await Experience.updateOne({ slug }, { $setOnInsert: {
      slug, title: experience.title.en, titleFr: experience.title.fr,
      employer: experience.employer, location: experience.location.en, locationFr: experience.location.fr,
      completionDate: experience.period.en, description: experience.summary.en, descriptionFr: experience.summary.fr,
      highlights: experience.highlights.en, highlightsFr: experience.highlights.fr, sortOrder: index,
    } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true })
  }
  console.info(`${EXPERIENCE.length} experiences initialized when missing.`)
}
