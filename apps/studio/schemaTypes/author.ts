import {defineField, defineType} from 'sanity'

export const author = defineType({
  name: 'author',
  title: 'Author',
  type: 'document',
  fields: [
    defineField({name: 'name', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'isOrganization', type: 'boolean', initialValue: false}),
    defineField({name: 'slug', type: 'slug', options: {source: 'name', maxLength: 96}}),
    defineField({name: 'image', type: 'image', options: {hotspot: true}}),
    defineField({
      name: 'role',
      type: 'string',
      description: 'For example: Ayurvedic Physician',
    }),
    defineField({name: 'bio', type: 'text', rows: 4}),
  ],
  preview: {select: {title: 'name', subtitle: 'role', media: 'image'}},
})
