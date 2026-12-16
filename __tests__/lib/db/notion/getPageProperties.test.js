/**
 * @jest-environment node
 */

import { adjustPageProperties } from '@/lib/db/notion/getPageProperties'

jest.mock('notion-utils', () => ({
  getDateValue: jest.fn(),
  getTextContent: jest.fn()
}))

jest.mock('@/lib/db/notion/getNotionAPI', () => ({
  __esModule: true,
  default: {
    getUsers: jest.fn()
  }
}))

describe('adjustPageProperties', () => {
  it('adds the mapped category prefix to pages', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%/%year%/%month%/%day%',
      POST_URL_PREFIX_MAPPING_CATEGORY: {
        Guide: 'manual'
      },
      PSEUDO_STATIC: false
    }

    const mappedPage = {
      id: 'page-id',
      type: 'Page',
      slug: 'a-manual',
      category: 'Guide'
    }

    adjustPageProperties(mappedPage, NOTION_CONFIG)

    expect(mappedPage.slug).toBe('manual/a-manual')
    expect(mappedPage.href).toBe('/manual/a-manual')
  })

  it('adds the raw category name to pages whose category is not mapped', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%',
      POST_URL_PREFIX_MAPPING_CATEGORY: { Guide: 'manual' },
      PSEUDO_STATIC: false
    }

    const plainPage = {
      id: 'plain-id',
      type: 'Page',
      slug: 'a-book',
      category: 'Book'
    }

    adjustPageProperties(plainPage, NOTION_CONFIG)

    expect(plainPage.slug).toBe('Book/a-book')
    expect(plainPage.href).toBe('/Book/a-book')
  })

  it('keeps date segments for pages that have a Date', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%/%year%/%month%/%day%',
      POST_URL_PREFIX_MAPPING_CATEGORY: { Guide: 'manual' },
      PSEUDO_STATIC: false
    }
    const page = {
      id: 'page-id',
      type: 'Page',
      slug: 'a-manual',
      category: 'Guide',
      date: { start_date: '2026-08-01' },
      publishDay: '2026-08-01'
    }

    adjustPageProperties(page, NOTION_CONFIG)

    expect(page.slug).toBe('manual/2026/08/01/a-manual')
    expect(page.href).toBe('/manual/2026/08/01/a-manual')
  })

  it('falls back to /category/slug for pages without a Date even when publishDay came from created_time', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%/%year%/%month%/%day%',
      POST_URL_PREFIX_MAPPING_CATEGORY: { Guide: 'manual' },
      PSEUDO_STATIC: false
    }
    const page = {
      id: 'page-id',
      type: 'Page',
      slug: 'a-manual',
      category: 'Guide',
      publishDay: '2026-08-01'
    }

    adjustPageProperties(page, NOTION_CONFIG)

    expect(page.slug).toBe('manual/a-manual')
    expect(page.href).toBe('/manual/a-manual')
  })

  it('does not append .html to pages even when PSEUDO_STATIC is on', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%',
      POST_URL_PREFIX_MAPPING_CATEGORY: {},
      PSEUDO_STATIC: true
    }
    const aboutPage = { id: 'about-id', type: 'Page', slug: 'about' }
    const linksPage = { id: 'links-id', type: 'Page', slug: 'links' }

    adjustPageProperties(aboutPage, NOTION_CONFIG)
    adjustPageProperties(linksPage, NOTION_CONFIG)

    expect(aboutPage.href).toBe('/about')
    expect(linksPage.href).toBe('/links')
  })

  it('does not append .html to menus or notices', () => {
    const NOTION_CONFIG = { PSEUDO_STATIC: true }
    const menu = { id: 'menu-id', type: 'Menu', slug: '/archive', title: '归档' }
    const notice = { id: 'notice-id', type: 'Notice', slug: '#' }

    adjustPageProperties(menu, NOTION_CONFIG)
    adjustPageProperties(notice, NOTION_CONFIG)

    expect(menu.href).toBe('/archive')
    expect(notice.href).toBe('#')
  })

  it('prefixes category for slug / Nº ID / UUID posts alike', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%',
      POST_URL_PREFIX_MAPPING_CATEGORY: { 技术分享: 'technology' },
      PSEUDO_STATIC: true
    }
    const id = 'a232cce950e382679d11010ac065912e'

    const slugPost = {
      id,
      type: 'Post',
      slug: 'example-1',
      category: '技术分享'
    }
    const notionIdPost = {
      id,
      type: 'Post',
      slug: '',
      notionId: '44',
      category: '技术分享'
    }
    const uuidPost = {
      id,
      type: 'Post',
      slug: '',
      category: '技术分享'
    }

    adjustPageProperties(slugPost, NOTION_CONFIG)
    adjustPageProperties(notionIdPost, NOTION_CONFIG)
    adjustPageProperties(uuidPost, NOTION_CONFIG)

    expect(slugPost.slug).toBe('technology/example-1.html')
    expect(slugPost.href).toBe('/technology/example-1.html')
    expect(notionIdPost.href).toBe('/technology/44.html')
    expect(uuidPost.href).toBe(`/technology/${id}.html`)
  })

  it('omits the category segment only when the post has no category', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%',
      POST_URL_PREFIX_MAPPING_CATEGORY: { 技术分享: 'technology' },
      PSEUDO_STATIC: true
    }
    const notionIdPost = {
      id: 'a232cce950e382679d11010ac065912e',
      type: 'Post',
      slug: '',
      notionId: '15'
    }

    adjustPageProperties(notionIdPost, NOTION_CONFIG)

    expect(notionIdPost.href).toBe('/15.html')
  })

  it('keeps post paths untouched when PSEUDO_STATIC is off', () => {
    const NOTION_CONFIG = {
      POST_URL_PREFIX: '%category%',
      POST_URL_PREFIX_MAPPING_CATEGORY: {},
      PSEUDO_STATIC: false
    }
    const post = { id: 'pid', type: 'Post', slug: 'hello', category: 'chat' }

    adjustPageProperties(post, NOTION_CONFIG)

    expect(post.href).toBe('/chat/hello')
  })
})
