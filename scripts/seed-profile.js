import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDatabase } from '../server/db/connect.js'
import { seedProfileAndSkills } from './seed-profile-data.js'

try {
  await connectDatabase()
  await seedProfileAndSkills()
} catch (error) {
  console.error(`Profile seed failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
