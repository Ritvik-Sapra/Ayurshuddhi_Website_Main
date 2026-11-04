import {defineField, defineType} from 'sanity'

export const seo = defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  fields: [
    defineField({name: 'metaTitle', type: 'string', validation: (rule) => rule.max(60)}),
    defineField({
      name: 'metaDescription',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(160),
    }),
    defineField({name: 'ogImage', title: 'Open Graph image', type: 'image'}),
  ],
})
