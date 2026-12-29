import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import en from '../../../../../messages/en.json'

vi.mock('next/navigation', () => ({ usePathname: () => '/courses/c1/tests' }))
vi.mock('@/app/(app)/notifications/actions', () => ({ inboxUnreadAction: vi.fn() }))

import { CourseFrame } from './course-frame'

it('measures the highlight on the tab items, which are placed relative to the list', () => {
  const course = { id: 'c1', title: 'Algo', code: null, semester: 1, classId: 'k1', className: 'L1', lecturerName: 'Ada' }
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en}>
      <CourseFrame course={course} lecturer={false} delegate={false} students={null}>
        {null}
      </CourseFrame>
    </NextIntlClientProvider>,
  )
  expect(html).toMatch(/<li[^>]* data-place="tests"/)
  expect(html).not.toMatch(/<a[^>]* data-place=/)
})
