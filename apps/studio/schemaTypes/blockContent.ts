import {defineArrayMember, defineField, defineType} from 'sanity'

export const blockContent = defineType({
  name: 'blockContent',
  title: 'Body',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [
        {title: 'Normal', value: 'normal'},
        {title: 'Heading 2', value: 'h2'},
        {title: 'Heading 3', value: 'h3'},
        {title: 'Quote', value: 'blockquote'},
      ],
      lists: [
        {title: 'Bullet', value: 'bullet'},
        {title: 'Numbered', value: 'number'},
      ],
      marks: {
        decorators: [
          {title: 'Strong', value: 'strong'},
          {title: 'Emphasis', value: 'em'},
        ],
        annotations: [
          {
            name: 'link',
            title: 'Link',
            type: 'object',
            fields: [
              defineField({
                name: 'href',
                title: 'URL',
                type: 'url',
                validation: (rule) =>
                  rule.required().uri({scheme: ['http', 'https', 'mailto', 'tel']}),
              }),
            ],
          },
        ],
      },
    }),
    defineArrayMember({
      name: 'bodyImage',
      title: 'Image',
      type: 'image',
      options: {hotspot: true},
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt text',
          type: 'string',
          validation: (rule) => rule.required(),
        }),
        defineField({name: 'caption', type: 'string'}),
      ],
    }),
    defineArrayMember({
      name: 'callout',
      title: 'Callout',
      type: 'object',
      fields: [
        defineField({
          name: 'tone',
          type: 'string',
          initialValue: 'info',
          options: {
            list: [
              {title: 'Info', value: 'info'},
              {title: 'Caution', value: 'caution'},
            ],
            layout: 'radio',
          },
          validation: (rule) => rule.required(),
        }),
        defineField({name: 'text', type: 'text', rows: 3, validation: (rule) => rule.required()}),
      ],
      preview: {select: {title: 'text', subtitle: 'tone'}},
    }),
    defineArrayMember({
      name: 'cta',
      title: 'Call to action',
      type: 'object',
      fields: [
        defineField({name: 'heading', type: 'string', validation: (rule) => rule.required()}),
        defineField({name: 'text', type: 'text', rows: 2}),
        defineField({name: 'buttonLabel', type: 'string', validation: (rule) => rule.required()}),
        defineField({
          name: 'serviceSlug',
          type: 'string',
          description: 'Slug of the service page on the main site, e.g. "panchakarma".',
          validation: (rule) => rule.required(),
        }),
      ],
      preview: {select: {title: 'heading', subtitle: 'serviceSlug'}},
    }),
  ],
})
