import { z } from '@hono/zod-openapi';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { COMMON_HELP } from './params';

// Basic schools (KG, primary and JHS on one site) also count as kindergarten,
// primary and JHS, because that's what someone searching for those wants.
const SCHOOL_LEVELS = {
  creche: ['education.childcare'],
  kindergarten: ['education.school.kindergarten', 'education.school.basic'],
  primary: ['education.school.primary', 'education.school.basic'],
  jhs: ['education.school.jhs', 'education.school.basic'],
  basic: ['education.school.basic'],
  shs: ['education.school.shs'],
  tvet: ['education.tvet'],
  college_of_education: ['education.college.education'],
  nursing_college: ['education.college.nursing'],
  university: ['education.university', 'education.university.technical'],
  technical_university: ['education.university.technical'],
  tertiary: [
    'education.college',
    'education.college.education',
    'education.college.nursing',
    'education.university',
    'education.university.technical',
  ],
} as const;

type SchoolLevel = keyof typeof SCHOOL_LEVELS;

const LEVEL_KEYS = Object.keys(SCHOOL_LEVELS) as [SchoolLevel, ...SchoolLevel[]];

export const schools = defineCollection({
  path: '/schools',
  tag: 'Schools',
  summary: 'Schools, from crèche to university',
  description: [
    'Crèches, kindergartens, primary, JHS, SHS, TVET institutes, colleges of education,',
    'nursing and midwifery colleges, and universities.',
    '',
    '`level=primary` also includes basic schools (KG + primary + JHS on one site).',
    '`level=tertiary` covers every college and university.',
    '',
    COMMON_HELP,
  ].join('\n'),
  base: { category: 'education' },
  example: EXAMPLES.schools,
  query: {
    level: z.enum(LEVEL_KEYS).optional().openapi({ description: 'School level', example: 'shs' }),
  },
  filters: (query) => (query.level ? { categories: SCHOOL_LEVELS[query.level] } : {}),
});
