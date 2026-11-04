import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {schemaTypes} from './schemaTypes'

const shared = {
  title: 'blogs.ayurshuddhiwellness',
  projectId: 'cncydv6r',
  plugins: [structureTool(), visionTool()],
  schema: {types: schemaTypes},
}

export default defineConfig([
  {
    ...shared,
    name: 'production',
    title: `${shared.title} (production)`,
    dataset: 'production',
    basePath: '/production',
  },
  {
    ...shared,
    name: 'development',
    title: `${shared.title} (development)`,
    dataset: 'development',
    basePath: '/development',
  },
])
